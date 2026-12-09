import { sql } from 'drizzle-orm'
import { sqliteTable, text, real } from 'drizzle-orm/sqlite-core'
import { users } from './users.ts'
import { columns } from './columns.ts'
import { types } from './types.ts'

export const issues = sqliteTable('issues', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  description: text('description').notNull(),
  context: text('context').notNull(),
  columnId: text('column_id')
    .notNull()
    .references(() => columns.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  dueDate: text('due_date'),
  assigneeId: text('assignee_id').references(() => users.id, { onDelete: 'set null' }),
  importanceWeight: text('importance_weight', { enum: ['low', 'medium', 'high', 'critical'] })
    .notNull()
    .default('medium'),
  position: real('position').notNull().default(0),
  typeId: text('type_id')
    .notNull()
    .references(() => types.id, { onDelete: 'cascade' }),
  tool: text('tool', {
    enum: ['Not Selected', 'Gemini', 'Claude', 'ChatGPT', 'Copilot', 'Multiple', 'Other'],
  })
    .notNull()
    .default('Not Selected'),
})

export type Issue = typeof issues.$inferSelect
export type NewIssue = typeof issues.$inferInsert
