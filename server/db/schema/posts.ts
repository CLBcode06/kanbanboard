
import { sql } from 'drizzle-orm'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users.ts'

export const posts = sqliteTable('posts', {
  id: integer('id').primaryKey({ autoIncrement: true }),

  title: text('title').notNull(),

  body: text('body').notNull().default(''),

  published: integer('published', { mode: 'boolean' })
      .notNull()
      .default(false),

  authorId: text('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

  createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
})

export type Post = typeof posts.$inferSelect
export type NewPost = typeof posts.$inferInsert
