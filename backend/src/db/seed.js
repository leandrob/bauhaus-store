// Seeds the database with realistic demo data.
// Running this wipes existing rows first so the result is deterministic.
import bcrypt from 'bcryptjs';
import db from './db.js';
import './init.js'; // ensure schema exists

const img = (seed) => `https://picsum.photos/seed/${seed}/700/700`;

console.log('Seeding database...');

const wipe = db.transaction(() => {
  const tables = [
    'inventory_movements', 'order_items', 'orders', 'cart_items', 'carts',
    'product_images', 'products', 'categories', 'addresses', 'customers',
    'activities', 'store_settings', 'users',
  ];
  for (const t of tables) db.prepare(`DELETE FROM ${t}`).run();
  db.prepare("DELETE FROM sqlite_sequence").run();
});
wipe();

// ---- Store settings ----
const settings = {
  store_name: 'Bauhaus Store',
  currency: 'USD',
  tax_rate: '0.08',
  low_stock_threshold: '5',
  support_email: 'support@bauhausstore.test',
};
for (const [key, value] of Object.entries(settings)) {
  db.prepare('INSERT INTO store_settings (key, value) VALUES (?, ?)').run(key, value);
}

// ---- Users ----
const adminHash = bcrypt.hashSync('admin123', 10);
const adminId = db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)')
  .run('admin@store.test', adminHash, 'admin').lastInsertRowid;

const customerHash = bcrypt.hashSync('password123', 10);
const customerSeed = [
  ['ada@example.com', 'Ada', 'Lovelace', '555-0101'],
  ['grace@example.com', 'Grace', 'Hopper', '555-0102'],
  ['alan@example.com', 'Alan', 'Turing', '555-0103'],
  ['katherine@example.com', 'Katherine', 'Johnson', '555-0104'],
];
const customerIds = [];
for (const [email, first, last, phone] of customerSeed) {
  const userId = db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)')
    .run(email, customerHash, 'customer').lastInsertRowid;
  const customerId = db.prepare(
    'INSERT INTO customers (user_id, first_name, last_name, email, phone) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, first, last, email, phone).lastInsertRowid;
  customerIds.push(customerId);
  db.prepare(`
    INSERT INTO addresses (customer_id, type, is_default, name, line1, city, state, postal_code, country, phone)
    VALUES (?, 'shipping', 1, ?, ?, ?, ?, ?, 'USA', ?)
  `).run(customerId, `${first} ${last}`, '123 Maple Street', 'Springfield', 'IL', '62701', phone);
}

// ---- Categories ----
const categorySeed = [
  ['Electronics', 'Gadgets, audio, and smart devices'],
  ['Home & Kitchen', 'Everything for a cozy, functional home'],
  ['Apparel', 'Comfortable everyday clothing'],
  ['Outdoors', 'Gear for trails, camps, and adventures'],
  ['Books', 'Stories and knowledge worth keeping'],
  ['Accessories', 'The finishing touches'],
];
const categoryIds = {};
for (const [name, description] of categorySeed) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const id = db.prepare(
    'INSERT INTO categories (name, slug, description, status) VALUES (?, ?, ?, ?)'
  ).run(name, slug, description, 'active').lastInsertRowid;
  categoryIds[name] = id;
}

// ---- Products ----
// [name, category, price, compareAt, qty, short, featured]
const productSeed = [
  ['Aurora Wireless Headphones', 'Electronics', 129.99, 169.99, 24, 'Immersive sound with active noise cancellation.', 1],
  ['Pulse Smart Watch', 'Electronics', 199.0, 249.0, 15, 'Track fitness, sleep, and notifications.', 1],
  ['Nimbus Bluetooth Speaker', 'Electronics', 59.99, null, 40, 'Room-filling sound in a pocket size.', 0],
  ['Vertex Mechanical Keyboard', 'Electronics', 89.99, 109.99, 18, 'Tactile switches for satisfying typing.', 1],
  ['Lumen Desk Lamp', 'Home & Kitchen', 39.99, null, 30, 'Adjustable warm-to-cool LED lighting.', 0],
  ['Terra Ceramic Mug Set', 'Home & Kitchen', 24.99, 34.99, 50, 'Set of four hand-glazed mugs.', 0],
  ['Sift Pour-Over Coffee Maker', 'Home & Kitchen', 32.0, null, 22, 'Clean, balanced coffee every morning.', 1],
  ['Hearth Cast Iron Skillet', 'Home & Kitchen', 45.0, 59.0, 12, 'Pre-seasoned and built to last.', 0],
  ['Cloud Cotton Tee', 'Apparel', 19.99, null, 80, 'Soft, breathable everyday t-shirt.', 0],
  ['Summit Hoodie', 'Apparel', 49.99, 64.99, 35, 'Cozy fleece-lined pullover hoodie.', 1],
  ['Drift Linen Shirt', 'Apparel', 44.0, null, 26, 'Lightweight shirt for warm days.', 0],
  ['Stride Running Socks', 'Apparel', 12.99, null, 100, 'Cushioned, moisture-wicking comfort.', 0],
  ['Trailhead Backpack 30L', 'Outdoors', 79.99, 99.99, 20, 'Durable pack for day hikes and travel.', 1],
  ['Beacon Camping Lantern', 'Outdoors', 28.99, null, 33, 'Rechargeable, water-resistant light.', 0],
  ['Ridge Insulated Bottle', 'Outdoors', 27.0, 35.0, 60, 'Keeps drinks cold 24h, hot 12h.', 0],
  ['Canyon Trekking Poles', 'Outdoors', 54.99, null, 14, 'Lightweight aluminum, shock-absorbing.', 0],
  ['The Quiet Algorithm', 'Books', 16.99, null, 45, 'A novel about code and consequences.', 0],
  ['Foundations of Design', 'Books', 29.99, 39.99, 27, 'A practical guide to visual thinking.', 1],
  ['Gardens of the Mind', 'Books', 14.99, null, 38, 'Essays on creativity and focus.', 0],
  ['Cosmos Pocket Guide', 'Books', 11.99, null, 52, 'A stargazing companion for beginners.', 0],
  ['Eclipse Sunglasses', 'Accessories', 34.99, 44.99, 41, 'Polarized lenses with UV400 protection.', 0],
  ['Anchor Leather Wallet', 'Accessories', 39.0, null, 29, 'Full-grain leather, slim profile.', 1],
  ['Loop Canvas Tote', 'Accessories', 18.99, null, 70, 'Roomy, washable everyday carry-all.', 0],
  ['Tempo Minimalist Watch', 'Accessories', 89.0, 119.0, 16, 'Clean dial, genuine leather strap.', 1],
  ['Halo Phone Stand', 'Accessories', 15.99, null, 3, 'Adjustable aluminum desk stand.', 0],
  ['Verge Wireless Charger', 'Electronics', 29.99, 39.99, 4, 'Fast 15W Qi charging pad.', 0],
];

const insertProduct = db.prepare(`
  INSERT INTO products
    (name, slug, description, short_description, sku, price, compare_at_price,
     category_id, inventory_qty, status, featured)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
`);
const insertImage = db.prepare(
  'INSERT INTO product_images (product_id, url, alt, position) VALUES (?, ?, ?, ?)'
);
const insertMovement = db.prepare(
  'INSERT INTO inventory_movements (product_id, change, reason, resulting_qty) VALUES (?, ?, ?, ?)'
);

const products = [];
productSeed.forEach(([name, cat, price, compareAt, qty, short, featured], i) => {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const sku = `SKU-${String(1000 + i)}`;
  const description = `${short} ${name} is crafted with care and built for everyday use. ` +
    `Thoughtful details, dependable quality, and a design that fits right in.`;
  const id = insertProduct.run(
    name, slug, description, short, sku, price, compareAt,
    categoryIds[cat], qty, featured
  ).lastInsertRowid;
  insertImage.run(id, img(slug), name, 0);
  insertImage.run(id, img(`${slug}-2`), name, 1);
  insertMovement.run(id, qty, 'initial', qty);
  products.push({ id, name, price, sku, qty });
});

// ---- Sample orders in various statuses ----
const orderConfigs = [
  { customer: 0, items: [[0, 1], [2, 2]], payment: 'paid', fulfillment: 'fulfilled', status: 'completed', daysAgo: 9 },
  { customer: 1, items: [[9, 1], [11, 3]], payment: 'paid', fulfillment: 'unfulfilled', status: 'confirmed', daysAgo: 4 },
  { customer: 2, items: [[12, 1]], payment: 'paid', fulfillment: 'partially_fulfilled', status: 'confirmed', daysAgo: 2 },
  { customer: 3, items: [[17, 1], [23, 1]], payment: 'pending', fulfillment: 'unfulfilled', status: 'pending', daysAgo: 1 },
  { customer: 0, items: [[20, 2]], payment: 'failed', fulfillment: 'cancelled', status: 'cancelled', daysAgo: 1 },
  { customer: 1, items: [[6, 1], [5, 1]], payment: 'paid', fulfillment: 'fulfilled', status: 'completed', daysAgo: 6 },
];

const taxRate = Number(settings.tax_rate);
let orderCounter = 4800;
for (const cfg of orderConfigs) {
  const customerId = customerIds[cfg.customer];
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId);
  const address = db.prepare('SELECT * FROM addresses WHERE customer_id = ? LIMIT 1').get(customerId);
  const addressJson = JSON.stringify({
    name: `${customer.first_name} ${customer.last_name}`,
    line1: address.line1, city: address.city, state: address.state,
    postal_code: address.postal_code, country: address.country, phone: address.phone,
  });

  let subtotal = 0;
  const lines = cfg.items.map(([idx, qty]) => {
    const p = products[idx];
    const total = p.price * qty;
    subtotal += total;
    return { p, qty, total };
  });
  const tax = Math.round(subtotal * taxRate * 100) / 100;
  const shipping = 5.99;
  const total = Math.round((subtotal + tax + shipping) * 100) / 100;
  const createdAt = `datetime('now', '-${cfg.daysAgo} days')`;

  const orderNumber = `ORD-SEED-${orderCounter++}`;
  const orderId = db.prepare(`
    INSERT INTO orders
      (order_number, customer_id, customer_email, subtotal, tax, shipping_cost, total,
       payment_status, fulfillment_status, order_status, shipping_method,
       shipping_address, billing_address, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'standard', ?, ?, '', ${createdAt}, ${createdAt})
  `).run(
    orderNumber, customerId, customer.email, subtotal, tax, shipping, total,
    cfg.payment, cfg.fulfillment, cfg.status, addressJson, addressJson
  ).lastInsertRowid;

  for (const { p, qty, total } of lines) {
    db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, sku, price, quantity, total)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(orderId, p.id, p.name, p.sku, p.price, qty, total);

    // Reflect paid orders in inventory.
    if (cfg.payment === 'paid') {
      const current = db.prepare('SELECT inventory_qty FROM products WHERE id = ?').get(p.id).inventory_qty;
      const newQty = Math.max(0, current - qty);
      db.prepare('UPDATE products SET inventory_qty = ? WHERE id = ?').run(newQty, p.id);
      insertMovement.run(p.id, -qty, 'order', newQty);
    }
  }
}

// ---- Seed activity feed entries ----
const activitySeed = [
  ['customer_registered', 'New customer registered: ada@example.com'],
  ['product_created', 'Product created: Aurora Wireless Headphones'],
  ['order_placed', 'New order ORD-SEED-4800 — $235.93'],
  ['inventory_changed', 'Inventory for Halo Phone Stand is running low'],
  ['order_status_changed', 'Order ORD-SEED-4800: confirmed → completed'],
];
for (const [type, message] of activitySeed) {
  db.prepare('INSERT INTO activities (type, message) VALUES (?, ?)').run(type, message);
}

console.log('Seed complete.');
console.log('  Admin login:    admin@store.test / admin123');
console.log('  Customer login: ada@example.com / password123');
