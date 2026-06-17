#!/bin/sh
set -e

# Seed the database the first time the container runs (when no DB file exists).
if [ ! -f "$DATABASE_PATH" ]; then
  echo "No database found — initializing and seeding..."
  node src/db/seed.js
else
  echo "Existing database found at $DATABASE_PATH — skipping seed."
fi

exec "$@"
