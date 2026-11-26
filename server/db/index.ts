import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema/index.ts'

// The whole database is this one local file.
//
// Development-user mode (CM6311 Issue #9, see server/routes/devAuth.ts) uses
// an isolated database file so development-only data never touches
// data/app.db. DATABASE_PATH always wins when set. Remove the development
// branch together with server/routes/devAuth.ts once the real session system
// lands.
const devUserMode =
  process.env.NODE_ENV !== 'production' && process.env.DEV_USER_ENABLED === '1'

const sqlite = new Database(
  process.env.DATABASE_PATH ?? (devUserMode ? 'data/app.dev.db' : 'data/app.db'),
)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })

migrate(db, { migrationsFolder: 'drizzle' })
