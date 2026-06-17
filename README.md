# Bauhaus Store — E-commerce Platform

A complete, modern e-commerce prototype with a customer storefront and an admin
dashboard. Built to be simple, readable, and runnable with a single command.

- **Frontend:** React (SPA) + Vite + Tailwind CSS + shadcn/ui-style components
- **Backend:** Node.js + Express + SQLite (`better-sqlite3`) + WebSockets (`ws`)
- **Auth:** JWT-based, role-based access (admin / customer)
- **Real-time:** Live updates across storefront and admin via WebSockets
- **Infra:** Single Docker image, one-command startup

---

## Quick start (Docker — recommended)

You only need Docker installed.

```bash
docker compose up --build
```

Then open **http://localhost:4000**.

The database is automatically created and seeded the first time the container
starts (a Docker volume keeps it across restarts).

### Default logins

| Role     | Email                | Password      |
|----------|----------------------|---------------|
| Admin    | `admin@store.test`   | `admin123`    |
| Customer | `ada@example.com`    | `password123` |

Other seeded customers: `grace@example.com`, `alan@example.com`,
`katherine@example.com` (all use `password123`).

- Storefront: http://localhost:4000/
- Admin dashboard: http://localhost:4000/admin (or click **Admin** in the footer)

---

## Running locally without Docker

Requires Node.js 18+.

**1. Backend**

```bash
cd backend
npm install
npm run reset-db   # initializes schema + seeds demo data
npm run dev        # starts API + WebSocket server on :4000
```

**2. Frontend (separate terminal)**

```bash
cd frontend
npm install
npm run dev        # Vite dev server on :5173 (proxies /api and /ws to :4000)
```

Open **http://localhost:5173** for the storefront with hot reload.

To build the production bundle (served by the backend at :4000):

```bash
cd frontend && npm run build
cd ../backend && npm start
```

Useful backend scripts:

| Command            | Description                                  |
|--------------------|----------------------------------------------|
| `npm run init-db`  | Create tables (idempotent)                   |
| `npm run seed`     | Wipe + reseed demo data                       |
| `npm run reset-db` | Init then seed                                |
| `npm run dev`      | Start with file watching                      |

---

## Features

### Customer storefront
- Homepage with hero, categories, featured products, and new arrivals
- Product listing with search, category, price, and sort filters (state kept in the URL)
- Category pages and full-text product search
- Product detail page with image gallery, live stock, and quantity selector
- Persistent shopping cart (survives reloads, handles out-of-stock gracefully)
- Simple checkout: contact, shipping/billing, shipping method, **simulated payment**
- Order confirmation, customer order history, and order detail
- Fully responsive, mobile-first layout

### Admin dashboard
- Secure login with role check
- Overview with key metrics, a sales chart, recent orders, and a live activity feed
- Product management (create/edit/delete, search/filter, categories, status, images)
- Category management
- Inventory management with low-stock highlighting and manual adjustments
- Order management (search/filter, status updates for payment/fulfillment/order)
- Customer management (search, detail, order history, internal notes)
- Store settings
- Polished SaaS UX: sidebar nav, tables, modals, toasts, confirm dialogs, empty/loading states

### Real-time (WebSockets)
A single `/ws` connection broadcasts simple `{ type, payload }` events. The frontend
subscribes per event type. Live behaviors include:
- New orders appear instantly in the admin dashboard + a toast pops anywhere in the admin
- Order detail updates live when an order changes
- Inventory changes update product availability live (storefront + cart + admin)
- Product create/update/delete reflect on the storefront without a refresh
- New activity entries stream into the dashboard feed

### Payments
Payments are **simulated** — no real processor. Checkout normally succeeds; tick
**“Simulate payment failure”** on the checkout page to exercise the failed-payment path.
Inventory is only reduced when a payment succeeds.

---

## Architecture

```
/backend
  src/
    index.js            Express app + HTTP server + static SPA + WebSocket wiring
    db/
      schema.sql        SQLite schema
      db.js             Database connection (better-sqlite3)
      init.js           Applies schema.sql
      seed.js           Wipes + inserts demo data
    middleware/auth.js  JWT signing + attachUser/requireAuth/requireAdmin
    websocket/hub.js    Tiny broadcast hub
    services/
      activity.js       Records + broadcasts activity feed entries
      helpers.js        slugify, unique slugs, order numbers, image hydration
    routes/             auth, products, categories, orders, customers,
                        inventory, activities, settings, dashboard
/frontend
  src/
    main.jsx            App providers (Auth, Cart, Toast)
    App.jsx             Routes + auth guards
    layouts/            StorefrontLayout, AdminLayout
    pages/store/        Storefront pages
    pages/admin/        Admin pages
    components/ui/      shadcn-style primitives (button, card, dialog, table, …)
    components/         ProductCard, ProductImage
    contexts/           AuthContext, CartContext, ToastContext
    hooks/              useWebSocket, useSettings
    lib/                api client, utils (cn, formatMoney, dates)
Dockerfile              Two-stage build (frontend build → backend runtime)
docker-compose.yml      One-command startup with a persistent volume
```

**Key decisions (favoring simplicity):**
- **Single container / single origin.** Express serves the REST API, the WebSocket
  endpoint, and the built React SPA. No CORS or reverse proxy needed in production.
- **`better-sqlite3`** for synchronous, transactional, zero-config persistence.
- **JWT in `localStorage`** with a Bearer header — no session store to manage.
- **Cart lives client-side** in `localStorage`, so it persists across reloads for
  guests and customers alike. The order is created server-side at checkout, where
  stock is validated inside a transaction.
- **No global state library.** React context + hooks + `fetch` only.
- **One broadcast channel** for WebSockets — every client gets every event and
  decides what to do, which keeps the implementation easy to follow.

### Data model
`users`, `customers`, `addresses`, `categories`, `products`, `product_images`,
`carts`, `cart_items`, `orders`, `order_items`, `inventory_movements`,
`activities`, `store_settings`.

---

## Known limitations & future improvements
- **Simulated payments only** — no real payment processor integration.
- **Auth tokens in `localStorage`** are simple but susceptible to XSS; httpOnly
  cookies would be more secure for production.
- **Broadcast-everything WebSockets** are intentionally naive; a production app
  would scope events to rooms/roles and authenticate the socket.
- **Image handling** uses external placeholder URLs (picsum.photos) rather than
  real uploads; an upload pipeline / object storage would be a natural next step.
- **No automated test suite** — the focus here is a working, readable prototype.
- Pagination is basic (limit/offset); larger catalogs would benefit from
  cursor pagination and server-side caching.
- Cart is not merged server-side across devices; it is per-browser.

---

## License
Provided as-is for demonstration and prototyping purposes.
