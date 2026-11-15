import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema/index.ts'

// Open the SQLite database
const sqlite = new Database('data/app.db')

// Configure SQLite
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

// Initialise Drizzle with the database schema
export const db = drizzle(sqlite, { schema })

// Apply database migrations
migrate(db, { migrationsFolder: 'drizzle' })
