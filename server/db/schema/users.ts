import { sql } from 'drizzle-orm'
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

/**
 * SQLite table definition for application users.
 *
 * Stores user identity, authentication, and creation timestamp data.
 * The table uses a generated UUID text primary key, requires names,
 * a unique email address, a password value, and defaults the creation
 * timestamp to the current database timestamp.
 */
export const users = sqliteTable('users', {
  id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  isSuperAdmin: integer('is_super_admin', { mode: 'boolean' })
      .notNull()
      .default(false),
  createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
})

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
