import express from 'express';
import db from '../db/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../services/activity.js';
import { broadcast } from '../websocket/hub.js';
import { getSetting } from './settings.js';

const router = express.Router();

// GET /api/inventory — current stock levels, with low-stock flag.
router.get('/', requireAdmin, (req, res) => {
  const threshold = Number(getSetting('low_stock_threshold') || 5);
  const rows = db.prepare(`
    SELECT id, name, sku, inventory_qty, status
    FROM products
    ORDER BY inventory_qty ASC
  `).all();
  const products = rows.map((p) => ({ ...p, low_stock: p.inventory_qty <= threshold }));
  res.json({ products, threshold });
});

// GET /api/inventory/movements/:productId — movement history for one product.
router.get('/movements/:productId', requireAdmin, (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM inventory_movements WHERE product_id = ? ORDER BY created_at DESC LIMIT 100'
  ).all(Number(req.params.productId));
  res.json(rows);
});

// POST /api/inventory/:productId/adjust — set a new quantity manually.
// Body: { quantity } (absolute) or { change } (delta).
router.post('/:productId/adjust', requireAdmin, (req, res) => {
  const productId = Number(req.params.productId);
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const b = req.body || {};
  let newQty;
  let change;
  if (b.quantity != null) {
    newQty = Math.max(0, Number(b.quantity));
    change = newQty - product.inventory_qty;
  } else if (b.change != null) {
    change = Number(b.change);
    newQty = Math.max(0, product.inventory_qty + change);
  } else {
    return res.status(400).json({ error: 'Provide quantity or change' });
  }

  db.prepare("UPDATE products SET inventory_qty = ?, updated_at = datetime('now') WHERE id = ?")
    .run(newQty, productId);
  db.prepare(
    'INSERT INTO inventory_movements (product_id, change, reason, resulting_qty) VALUES (?, ?, ?, ?)'
  ).run(productId, change, b.reason || 'manual', newQty);

  logActivity('inventory_changed', `Inventory for ${product.name}: ${product.inventory_qty} → ${newQty}`, { id: productId });
  broadcast('inventory_changed', { productId, inventory_qty: newQty });
  res.json({ id: productId, inventory_qty: newQty });
});

export default router;
