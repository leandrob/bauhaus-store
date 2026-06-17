import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The database file lives in /data so it can be mounted as a Docker volume.
const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../../data/store.db');

// Ensure the containing directory exists before opening the connection.
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export default db;
export { DB_PATH };
