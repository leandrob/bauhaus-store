import express from 'express';
import db from '../db/db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../services/activity.js';
import { broadcast } from '../websocket/hub.js';
import { generateOrderNumber } from '../services/helpers.js';
import { getSetting } from './settings.js';

const router = express.Router();

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
const FULFILLMENT_STATUSES = ['unfulfilled', 'partially_fulfilled', 'fulfilled', 'cancelled'];
const ORDER_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

function getOrderWithItems(id) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) return null;
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
  return {
    ...order,
    items,
    shipping_address: order.shipping_address ? JSON.parse(order.shipping_address) : null,
    billing_address: order.billing_address ? JSON.parse(order.billing_address) : null,
  };
}

// POST /api/orders/checkout — create an order from cart items.
// Body: { items: [{ productId, quantity }], email, shippingAddress, billingAddress,
//         shippingMethod, paymentMethod, simulateFailure }
router.post('/checkout', (req, res) => {
  const b = req.body || {};
  const items = Array.isArray(b.items) ? b.items : [];
  if (items.length === 0) return res.status(400).json({ error: 'Cart is empty' });
  if (!b.email) return res.status(400).json({ error: 'Email is required' });

  const taxRate = Number(getSetting('tax_rate') || 0.08);
  const shippingCost = b.shippingMethod === 'express' ? 19.99 : (b.shippingMethod === 'standard' ? 5.99 : 0);

  // Validate stock and build line items inside a transaction.
  const runCheckout = db.transaction(() => {
    let subtotal = 0;
    const lineItems = [];

    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId);
      if (!product) throw httpError(400, `Product ${item.productId} not found`);
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) throw httpError(400, `Invalid quantity for ${product.name}`);
      if (product.inventory_qty < qty) {
        throw httpError(409, `Not enough stock for ${product.name} (only ${product.inventory_qty} left)`);
      }
      const lineTotal = product.price * qty;
      subtotal += lineTotal;
      lineItems.push({ product, qty, lineTotal });
    }

    const tax = Math.round(subtotal * taxRate * 100) / 100;
    const total = Math.round((subtotal + tax + shippingCost) * 100) / 100;

    // Fake payment: fail if explicitly requested (lets us demo a failed payment).
    const paymentSucceeded = !b.simulateFailure;
    const paymentStatus = paymentSucceeded ? 'paid' : 'failed';
    const orderStatus = paymentSucceeded ? 'confirmed' : 'pending';

    // Link to a customer if the user is logged in.
    let customerId = null;
    if (req.user) {
      const customer = db.prepare('SELECT * FROM customers WHERE user_id = ?').get(req.user.id);
      if (customer) customerId = customer.id;
    }

    const orderNumber = generateOrderNumber();
    const result = db.prepare(`
      INSERT INTO orders
        (order_number, customer_id, customer_email, subtotal, tax, shipping_cost, total,
         payment_status, fulfillment_status, order_status, shipping_method,
         shipping_address, billing_address, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unfulfilled', ?, ?, ?, ?, ?)
    `).run(
      orderNumber, customerId, b.email, subtotal, tax, shippingCost, total,
      paymentStatus, orderStatus, b.shippingMethod || 'standard',
      b.shippingAddress ? JSON.stringify(b.shippingAddress) : null,
      b.billingAddress ? JSON.stringify(b.billingAddress) : null,
      b.notes || ''
    );
    const orderId = result.lastInsertRowid;

    const itemStmt = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, sku, price, quantity, total)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    // Only reduce inventory when payment succeeds.
    for (const { product, qty, lineTotal } of lineItems) {
      itemStmt.run(orderId, product.id, product.name, product.sku, product.price, qty, lineTotal);
      if (paymentSucceeded) {
        const newQty = product.inventory_qty - qty;
        db.prepare("UPDATE products SET inventory_qty = ?, updated_at = datetime('now') WHERE id = ?")
          .run(newQty, product.id);
        db.prepare(
          'INSERT INTO inventory_movements (product_id, change, reason, resulting_qty) VALUES (?, ?, ?, ?)'
        ).run(product.id, -qty, 'order', newQty);
        broadcast('inventory_changed', { productId: product.id, inventory_qty: newQty });
      }
    }

    return { orderId, orderNumber, paymentSucceeded };
  });

  let outcome;
  try {
    outcome = runCheckout();
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    throw err;
  }

  const order = getOrderWithItems(outcome.orderId);
  if (outcome.paymentSucceeded) {
    logActivity('order_placed', `New order ${order.order_number} — $${order.total.toFixed(2)}`, { id: order.id });
    broadcast('order_placed', order);
  } else {
    logActivity('payment_failed', `Payment failed for order ${order.order_number}`, { id: order.id });
  }

  res.status(outcome.paymentSucceeded ? 201 : 402).json({
    success: outcome.paymentSucceeded,
    order,
  });
});

// GET /api/orders — admin list with search + filters.
router.get('/', requireAdmin, (req, res) => {
  const { q, payment_status, fulfillment_status, order_status } = req.query;
  const where = [];
  const params = [];
  if (q) { where.push('(order_number LIKE ? OR customer_email LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  if (payment_status) { where.push('payment_status = ?'); params.push(payment_status); }
  if (fulfillment_status) { where.push('fulfillment_status = ?'); params.push(fulfillment_status); }
  if (order_status) { where.push('order_status = ?'); params.push(order_status); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM orders ${whereSql} ORDER BY created_at DESC`).all(...params);
  res.json(rows);
});

// GET /api/orders/mine — the logged-in customer's own orders.
router.get('/mine', requireAuth, (req, res) => {
  const customer = db.prepare('SELECT * FROM customers WHERE user_id = ?').get(req.user.id);
  if (!customer) return res.json([]);
  const rows = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC').all(customer.id);
  res.json(rows);
});

// GET /api/orders/:id — order detail. Customers may only see their own.
router.get('/:id', requireAuth, (req, res) => {
  const order = getOrderWithItems(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (req.user.role !== 'admin') {
    const customer = db.prepare('SELECT * FROM customers WHERE user_id = ?').get(req.user.id);
    if (!customer || order.customer_id !== customer.id) {
      return res.status(403).json({ error: 'Not allowed' });
    }
  }
  res.json(order);
});

// PATCH /api/orders/:id — admin updates statuses / notes.
router.patch('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const b = req.body || {};

  const updates = [];
  const params = [];
  const changes = [];

  if (b.payment_status && PAYMENT_STATUSES.includes(b.payment_status) && b.payment_status !== order.payment_status) {
    updates.push('payment_status = ?'); params.push(b.payment_status);
    changes.push(['payment_status_changed', `Payment for ${order.order_number}: ${order.payment_status} → ${b.payment_status}`]);
  }
  if (b.fulfillment_status && FULFILLMENT_STATUSES.includes(b.fulfillment_status) && b.fulfillment_status !== order.fulfillment_status) {
    updates.push('fulfillment_status = ?'); params.push(b.fulfillment_status);
    changes.push(['fulfillment_status_changed', `Fulfillment for ${order.order_number}: ${order.fulfillment_status} → ${b.fulfillment_status}`]);
  }
  if (b.order_status && ORDER_STATUSES.includes(b.order_status) && b.order_status !== order.order_status) {
    updates.push('order_status = ?'); params.push(b.order_status);
    changes.push(['order_status_changed', `Order ${order.order_number}: ${order.order_status} → ${b.order_status}`]);
  }
  if (b.notes !== undefined) { updates.push('notes = ?'); params.push(b.notes); }

  if (updates.length) {
    updates.push("updated_at = datetime('now')");
    db.prepare(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`).run(...params, id);
  }

  for (const [type, message] of changes) logActivity(type, message, { id });

  const updated = getOrderWithItems(id);
  broadcast('order_updated', updated);
  res.json(updated);
});

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export default router;
export { getOrderWithItems };
