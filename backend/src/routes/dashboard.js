import express from 'express';
import db from '../db/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { getSetting } from './settings.js';

const router = express.Router();

// GET /api/dashboard — key metrics for the admin overview.
router.get('/', requireAdmin, (req, res) => {
  const threshold = Number(getSetting('low_stock_threshold') || 5);

  const totalRevenue = db.prepare(
    "SELECT COALESCE(SUM(total), 0) AS v FROM orders WHERE payment_status = 'paid'"
  ).get().v;
  const orderCount = db.prepare('SELECT COUNT(*) AS v FROM orders').get().v;
  const customerCount = db.prepare('SELECT COUNT(*) AS v FROM customers').get().v;
  const productCount = db.prepare("SELECT COUNT(*) AS v FROM products WHERE status = 'active'").get().v;
  const pendingOrders = db.prepare(
    "SELECT COUNT(*) AS v FROM orders WHERE order_status = 'pending'"
  ).get().v;
  const lowStock = db.prepare(
    'SELECT COUNT(*) AS v FROM products WHERE inventory_qty <= ?'
  ).get(threshold).v;

  const recentOrders = db.prepare(
    'SELECT * FROM orders ORDER BY created_at DESC LIMIT 8'
  ).all();

  // Revenue grouped by day for the last 14 days (for a simple chart).
  const salesByDay = db.prepare(`
    SELECT date(created_at) AS day, COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders
    FROM orders
    WHERE payment_status = 'paid' AND created_at >= datetime('now', '-14 days')
    GROUP BY date(created_at)
    ORDER BY day ASC
  `).all();

  const topProducts = db.prepare(`
    SELECT product_name, SUM(quantity) AS units, SUM(total) AS revenue
    FROM order_items
    GROUP BY product_name
    ORDER BY units DESC
    LIMIT 5
  `).all();

  res.json({
    metrics: { totalRevenue, orderCount, customerCount, productCount, pendingOrders, lowStock },
    recentOrders,
    salesByDay,
    topProducts,
  });
});

export default router;
