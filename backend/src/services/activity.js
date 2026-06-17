import db from '../db/db.js';
import { broadcast } from '../websocket/hub.js';

// Records an activity row and broadcasts it live to admin dashboards.
export function logActivity(type, message, meta = null) {
  const stmt = db.prepare(
    'INSERT INTO activities (type, message, meta) VALUES (?, ?, ?)'
  );
  const info = stmt.run(type, message, meta ? JSON.stringify(meta) : null);
  const activity = db
    .prepare('SELECT * FROM activities WHERE id = ?')
    .get(info.lastInsertRowid);
  broadcast('activity_created', activity);
  return activity;
}
