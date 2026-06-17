import express from 'express';
import db from '../db/db.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// GET /api/activities — recent activity feed for the admin dashboard.
router.get('/', requireAdmin, (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = db.prepare('SELECT * FROM activities ORDER BY created_at DESC LIMIT ?').all(limit);
  res.json(rows);
});

export default router;
