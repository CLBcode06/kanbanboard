
// Test-only replacement for server/db/index.ts.
// Same shape (export const db), but backed by an in-memory SQLite database
// so tests never touch data/app.db. Use it with:
//   vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

import path from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from '../db/schema/index.ts'

const sqlite = new Database(':memory:')

sqlite.pragma('foreign_keys = ON')

// Same database schema as production.
export const db = drizzle(sqlite, { schema })

// Build the tables from the real migrations.
// This helps tests detect differences between migrations and schema.
migrate(db, {
  migrationsFolder: path.resolve(
      import.meta.dirname,
      '../../drizzle',
  ),
})

/**
 * Empty every table and reset auto-increment IDs.
 * Call this in beforeEach() to isolate tests.
 */
export function resetDb() {
  sqlite.exec(`
        DELETE FROM auth_sessions;
        DELETE FROM posts;
        DELETE FROM users;
        DELETE FROM sqlite_sequence;
    `)
}
