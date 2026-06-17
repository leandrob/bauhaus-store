import express from 'express';
import db from '../db/db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// Reads a single setting value (used by other modules too).
export function getSetting(key) {
  const row = db.prepare('SELECT value FROM store_settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

// GET /api/settings — public; returns all settings as an object.
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM store_settings').all();
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json(settings);
});

// PUT /api/settings — admin; upserts provided keys.
router.put('/', requireAdmin, (req, res) => {
  const body = req.body || {};
  const stmt = db.prepare(`
    INSERT INTO store_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  const tx = db.transaction((entries) => {
    for (const [key, value] of entries) stmt.run(key, String(value));
  });
  tx(Object.entries(body));
  const rows = db.prepare('SELECT key, value FROM store_settings').all();
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json(settings);
});

export default router;
