// Test-only replacement for server/db/index.ts.
// Same shape (`export const db`), but backed by an in-memory SQLite database
// so tests never touch data/app.db. Use it with:
//   vi.mock('../db/index.ts', () => import('../test/testDb.ts'))
import path from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from '../db/schema/index.ts'

const sqlite = new Database(':memory:')
sqlite.pragma('foreign_keys = ON') // same as the real db, so ON DELETE CASCADE works

export const db = drizzle(sqlite, { schema })

// Build the tables from the real migrations, so tests fail if migrations and schema drift apart
migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, '../../drizzle') })

/** Empty every table and reset auto-increment ids. Call in beforeEach. */
export function resetDb() {
  const tables = sqlite
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table'
         AND name NOT LIKE 'sqlite_%'
         AND name != '__drizzle_migrations'`,
    )
    .all() as { name: string }[]

  sqlite.pragma('foreign_keys = OFF')
  try {
    for (const { name } of tables) {
      sqlite.exec(`DELETE FROM "${name}";`)
    }
    const hasSeq = sqlite
      .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'`)
      .get()
    if (hasSeq) {
      sqlite.exec(`DELETE FROM sqlite_sequence;`)
    }
  } finally {
    sqlite.pragma('foreign_keys = ON')
  }
}
