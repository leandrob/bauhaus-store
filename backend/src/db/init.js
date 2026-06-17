// Initializes the database by running schema.sql.
// Safe to run multiple times (uses CREATE TABLE IF NOT EXISTS).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import db, { DB_PATH } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Ensure the data directory exists.
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
db.exec(schema);

console.log(`Database initialized at ${DB_PATH}`);
