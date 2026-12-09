import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'
import { projects } from './projects.ts'
// import { icons } from './icons.ts'

export const types = sqliteTable('types', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  colourHex: integer('colour_hex').notNull(),
  //   iconId: text('icon_id')
  //     .notNull()
  //     .references(() => icons.id, { onDelete: 'cascade' }),
})

export type Type = typeof types.$inferSelect
export type NewType = typeof types.$inferInsert
