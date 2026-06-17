-- E-commerce database schema (SQLite)
-- Kept intentionally simple and readable.

PRAGMA foreign_keys = ON;

-- Users: both admins and customers authenticate here.
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'customer', -- 'admin' | 'customer'
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Customers: profile data linked 1:1 to a user (for customer accounts).
CREATE TABLE IF NOT EXISTS customers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  first_name  TEXT,
  last_name   TEXT,
  email       TEXT NOT NULL,
  phone       TEXT,
  notes       TEXT, -- internal admin notes
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Addresses belong to a customer; type marks default shipping/billing.
CREATE TABLE IF NOT EXISTS addresses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id  INTEGER REFERENCES customers(id) ON DELETE CASCADE,
  type         TEXT NOT NULL DEFAULT 'shipping', -- 'shipping' | 'billing'
  is_default   INTEGER NOT NULL DEFAULT 0,
  name         TEXT,
  line1        TEXT,
  line2        TEXT,
  city         TEXT,
  state        TEXT,
  postal_code  TEXT,
  country      TEXT,
  phone        TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Categories support an optional parent for simple hierarchy.
CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT,
  parent_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  status      TEXT NOT NULL DEFAULT 'active', -- 'active' | 'inactive'
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Products.
CREATE TABLE IF NOT EXISTS products (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  name              TEXT NOT NULL,
  slug              TEXT NOT NULL UNIQUE,
  description       TEXT,
  short_description TEXT,
  sku               TEXT,
  price             REAL NOT NULL DEFAULT 0,
  compare_at_price  REAL,
  category_id       INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  inventory_qty     INTEGER NOT NULL DEFAULT 0,
  status            TEXT NOT NULL DEFAULT 'active', -- 'draft' | 'active' | 'archived'
  featured          INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Product images (a product can have several; position orders them).
CREATE TABLE IF NOT EXISTS product_images (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url         TEXT NOT NULL,
  alt         TEXT,
  position    INTEGER NOT NULL DEFAULT 0
);

-- Carts: one open cart per user (guests use a client token, not stored here).
CREATE TABLE IF NOT EXISTS carts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cart_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  cart_id     INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 1,
  UNIQUE(cart_id, product_id)
);

-- Orders.
CREATE TABLE IF NOT EXISTS orders (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  order_number       TEXT NOT NULL UNIQUE,
  customer_id        INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  customer_email     TEXT NOT NULL,
  subtotal           REAL NOT NULL DEFAULT 0,
  tax                REAL NOT NULL DEFAULT 0,
  shipping_cost      REAL NOT NULL DEFAULT 0,
  total              REAL NOT NULL DEFAULT 0,
  payment_status     TEXT NOT NULL DEFAULT 'pending',    -- pending | paid | failed | refunded
  fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled',-- unfulfilled | partially_fulfilled | fulfilled | cancelled
  order_status       TEXT NOT NULL DEFAULT 'pending',    -- pending | confirmed | cancelled | completed
  shipping_method    TEXT,
  shipping_address   TEXT, -- JSON blob
  billing_address    TEXT, -- JSON blob
  notes              TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  sku          TEXT,
  price        REAL NOT NULL,
  quantity     INTEGER NOT NULL,
  total        REAL NOT NULL
);

-- Inventory movements: an audit log of every stock change.
CREATE TABLE IF NOT EXISTS inventory_movements (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  change      INTEGER NOT NULL,         -- positive or negative delta
  reason      TEXT,                     -- 'order', 'manual', 'restock', 'seed'
  resulting_qty INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Activity feed shown in the admin dashboard.
CREATE TABLE IF NOT EXISTS activities (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL,   -- e.g. 'product_created', 'order_placed'
  message     TEXT NOT NULL,
  meta        TEXT,            -- optional JSON
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Simple key/value store for store settings.
CREATE TABLE IF NOT EXISTS store_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_status   ON products(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_activities_created ON activities(created_at);
