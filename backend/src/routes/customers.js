import express from 'express';
import db from '../db/db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// GET /api/customers — admin list with search and order counts.
router.get('/', requireAdmin, (req, res) => {
  const { q } = req.query;
  const where = [];
  const params = [];
  if (q) {
    where.push('(first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR phone LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT c.*,
      (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS order_count,
      (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.customer_id = c.id AND o.payment_status = 'paid') AS total_spent
    FROM customers c
    ${whereSql}
    ORDER BY c.created_at DESC
  `).all(...params);
  res.json(rows);
});

// GET /api/customers/:id — detail with addresses and order history.
router.get('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  if (!customer) return res.status(404).json({ error: 'Customer not found' });
  const addresses = db.prepare('SELECT * FROM addresses WHERE customer_id = ?').all(id);
  const orders = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC').all(id);
  res.json({ ...customer, addresses, orders });
});

// PATCH /api/customers/:id — admin edits profile fields / internal notes.
router.patch('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Customer not found' });
  const b = req.body || {};
  db.prepare(`
    UPDATE customers SET first_name = ?, last_name = ?, phone = ?, notes = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.first_name ?? existing.first_name,
    b.last_name ?? existing.last_name,
    b.phone ?? existing.phone,
    b.notes ?? existing.notes,
    id
  );
  res.json(db.prepare('SELECT * FROM customers WHERE id = ?').get(id));
});

export default router;
