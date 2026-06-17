import express from 'express';
import db from '../db/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../services/activity.js';
import { broadcast } from '../websocket/hub.js';
import { slugify, uniqueSlug } from '../services/helpers.js';

const router = express.Router();

// GET /api/categories — list all, with product counts.
router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT c.*,
      (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
    FROM categories c
    ORDER BY c.name ASC
  `).all();
  res.json(rows);
});

router.get('/:slug', (req, res) => {
  const category = db.prepare('SELECT * FROM categories WHERE slug = ?').get(req.params.slug);
  if (!category) return res.status(404).json({ error: 'Category not found' });
  res.json(category);
});

router.post('/', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Name is required' });
  const slug = uniqueSlug('categories', b.slug ? slugify(b.slug) : slugify(b.name));
  const result = db.prepare(`
    INSERT INTO categories (name, slug, description, parent_id, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(b.name, slug, b.description || '', b.parent_id || null, b.status || 'active');
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid);
  logActivity('category_created', `Category created: ${category.name}`);
  broadcast('category_updated', category);
  res.status(201).json(category);
});

router.put('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Category not found' });
  const b = req.body || {};
  const slug = b.slug ? uniqueSlug('categories', slugify(b.slug), id) : existing.slug;
  db.prepare(`
    UPDATE categories SET name = ?, slug = ?, description = ?, parent_id = ?, status = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.name ?? existing.name, slug, b.description ?? existing.description,
    b.parent_id !== undefined ? b.parent_id : existing.parent_id,
    b.status ?? existing.status, id
  );
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  logActivity('category_updated', `Category updated: ${category.name}`);
  broadcast('category_updated', category);
  res.json(category);
});

router.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Category not found' });
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  logActivity('category_deleted', `Category deleted: ${existing.name}`);
  broadcast('category_deleted', { id });
  res.json({ ok: true });
});

export default router;
