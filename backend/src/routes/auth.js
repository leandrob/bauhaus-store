import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../db/db.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { logActivity } from '../services/activity.js';

const router = express.Router();

function publicUser(user) {
  return { id: user.id, email: user.email, role: user.role };
}

// Register a new customer account.
router.post('/register', (req, res) => {
  const { email, password, firstName, lastName, phone } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'Email already in use' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)')
    .run(email, hash, 'customer');
  const userId = result.lastInsertRowid;

  db.prepare(
    'INSERT INTO customers (user_id, first_name, last_name, email, phone) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, firstName || '', lastName || '', email, phone || '');

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  logActivity('customer_registered', `New customer registered: ${email}`);

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

// Log in (admins and customers share this endpoint).
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

// Return the current user + customer profile.
router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const customer = db.prepare('SELECT * FROM customers WHERE user_id = ?').get(user.id);
  res.json({ user: publicUser(user), customer: customer || null });
});

export default router;
