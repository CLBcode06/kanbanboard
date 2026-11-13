import { sql } from 'drizzle-orm'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const columns = sqliteTable('columns', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  projectId: integer('project_id').notNull()
    .references(() => projects.id),
  createdAt: text('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  position: integer('position').notNull().default(0)
})

export type Column = typeof columns.$inferSelect
export type NewColumn = typeof columns.$inferInsert