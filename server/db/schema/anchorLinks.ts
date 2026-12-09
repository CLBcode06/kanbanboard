import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { projects } from './projects.ts'

export const anchorLinks = sqliteTable('anchor_links', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  link: text('link').notNull().default(''),
  position: integer('position').notNull().default(0),
})

export type AnchorLink = typeof anchorLinks.$inferSelect
export type NewAnchorLink = typeof anchorLinks.$inferInsert
