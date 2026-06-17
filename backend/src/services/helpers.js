import db from '../db/db.js';

// Turns "Cool Product!" into "cool-product".
export function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Ensures a slug is unique in a given table by appending -2, -3, ... if needed.
export function uniqueSlug(table, base, excludeId = null) {
  let slug = base || 'item';
  let n = 1;
  while (true) {
    const candidate = n === 1 ? slug : `${slug}-${n}`;
    const row = excludeId
      ? db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).get(candidate, excludeId)
      : db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(candidate);
    if (!row) return candidate;
    n++;
  }
}

// Generates a human-friendly order number like ORD-20260617-4821.
export function generateOrderNumber() {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${datePart}-${rand}`;
}

// Attaches the image list to a product row.
export function withImages(product) {
  if (!product) return product;
  const images = db
    .prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY position ASC')
    .all(product.id);
  return { ...product, images, featured: !!product.featured };
}
