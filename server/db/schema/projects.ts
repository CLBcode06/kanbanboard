import { sql } from 'drizzle-orm'
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: text('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  ownerId: integer('owner_id').notNull(), 
  // temporarily an integer, because temp users use integers as Id
  // will need to be changed to text
})

export type Project = typeof projects.$inferSelect
export type NewProject = typeof projects.$inferInsert
