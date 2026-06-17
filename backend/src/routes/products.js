import express from 'express';
import db from '../db/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../services/activity.js';
import { broadcast } from '../websocket/hub.js';
import { slugify, uniqueSlug, withImages } from '../services/helpers.js';

const router = express.Router();

// GET /api/products  — public listing with search, filters, sorting.
// Query params: q, category (slug), status, featured, minPrice, maxPrice, sort, limit, offset
router.get('/', (req, res) => {
  const { q, category, status, featured, minPrice, maxPrice, sort, limit, offset } = req.query;
  const where = [];
  const params = [];

  // Public requests only see active products unless an explicit status is requested by admin.
  if (status) {
    where.push('p.status = ?');
    params.push(status);
  } else if (!req.user || req.user.role !== 'admin') {
    where.push("p.status = 'active'");
  }

  if (q) {
    where.push('(p.name LIKE ? OR p.description LIKE ? OR p.sku LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (category) {
    where.push('c.slug = ?');
    params.push(category);
  }
  if (featured === 'true') where.push('p.featured = 1');
  if (minPrice) { where.push('p.price >= ?'); params.push(Number(minPrice)); }
  if (maxPrice) { where.push('p.price <= ?'); params.push(Number(maxPrice)); }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  let orderSql = 'ORDER BY p.created_at DESC';
  if (sort === 'price_asc') orderSql = 'ORDER BY p.price ASC';
  if (sort === 'price_desc') orderSql = 'ORDER BY p.price DESC';
  if (sort === 'name_asc') orderSql = 'ORDER BY p.name ASC';

  const lim = Math.min(Number(limit) || 100, 200);
  const off = Number(offset) || 0;

  const rows = db.prepare(`
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    ${whereSql}
    ${orderSql}
    LIMIT ? OFFSET ?
  `).all(...params, lim, off);

  const total = db.prepare(`
    SELECT COUNT(*) AS n
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    ${whereSql}
  `).get(...params).n;

  res.json({ products: rows.map(withImages), total });
});

// GET /api/products/:slug — single product by slug.
router.get('/:slug', (req, res) => {
  const product = db.prepare(`
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.slug = ?
  `).get(req.params.slug);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(withImages(product));
});

// ---- Admin product management ----

router.post('/', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Name is required' });

  const slug = uniqueSlug('products', b.slug ? slugify(b.slug) : slugify(b.name));
  const result = db.prepare(`
    INSERT INTO products
      (name, slug, description, short_description, sku, price, compare_at_price,
       category_id, inventory_qty, status, featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.name, slug, b.description || '', b.short_description || '', b.sku || '',
    Number(b.price) || 0, b.compare_at_price ? Number(b.compare_at_price) : null,
    b.category_id || null, Number(b.inventory_qty) || 0,
    b.status || 'draft', b.featured ? 1 : 0
  );
  const productId = result.lastInsertRowid;

  saveImages(productId, b.images);
  if (Number(b.inventory_qty) > 0) {
    db.prepare(
      'INSERT INTO inventory_movements (product_id, change, reason, resulting_qty) VALUES (?, ?, ?, ?)'
    ).run(productId, Number(b.inventory_qty), 'initial', Number(b.inventory_qty));
  }

  const product = getFullProduct(productId);
  logActivity('product_created', `Product created: ${product.name}`, { id: productId });
  broadcast('product_created', product);
  broadcast('product_updated', product);
  res.status(201).json(product);
});

router.put('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  const b = req.body || {};

  const slug = b.slug
    ? uniqueSlug('products', slugify(b.slug), id)
    : existing.slug;

  db.prepare(`
    UPDATE products SET
      name = ?, slug = ?, description = ?, short_description = ?, sku = ?,
      price = ?, compare_at_price = ?, category_id = ?, status = ?, featured = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.name ?? existing.name, slug, b.description ?? existing.description,
    b.short_description ?? existing.short_description, b.sku ?? existing.sku,
    b.price != null ? Number(b.price) : existing.price,
    b.compare_at_price != null ? Number(b.compare_at_price) : existing.compare_at_price,
    b.category_id !== undefined ? b.category_id : existing.category_id,
    b.status ?? existing.status,
    b.featured != null ? (b.featured ? 1 : 0) : existing.featured,
    id
  );

  if (Array.isArray(b.images)) {
    db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
    saveImages(id, b.images);
  }

  const product = getFullProduct(id);
  logActivity('product_updated', `Product updated: ${product.name}`, { id });
  broadcast('product_updated', product);
  res.json(product);
});

router.delete('/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  logActivity('product_deleted', `Product deleted: ${existing.name}`, { id });
  broadcast('product_deleted', { id });
  res.json({ ok: true });
});

// Helpers
function saveImages(productId, images) {
  if (!Array.isArray(images)) return;
  const stmt = db.prepare(
    'INSERT INTO product_images (product_id, url, alt, position) VALUES (?, ?, ?, ?)'
  );
  images.forEach((img, i) => {
    const url = typeof img === 'string' ? img : img.url;
    const alt = typeof img === 'string' ? '' : img.alt || '';
    if (url) stmt.run(productId, url, alt, i);
  });
}

function getFullProduct(id) {
  const product = db.prepare(`
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.id = ?
  `).get(id);
  return withImages(product);
}

export default router;
