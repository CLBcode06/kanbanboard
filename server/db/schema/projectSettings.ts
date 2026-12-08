import { sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

export const projectSettings = sqliteTable('project_settings', {
  projectId: text('project_id').primaryKey(),
  // .references(() => project.id, { onDelete: 'cascade' }),
  settings: text('settings', { mode: 'json' })
    .$type<Partial<SettingsValues>>()
    .notNull()
    .default(sql`'{}'`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`)
    .$onUpdate(() => sql`CURRENT_TIMESTAMP`),
})

export type ProjectSettings = typeof projectSettings.$inferSelect

export const PROJECT_SETTINGS = {
  exampleSetting: {
    label: 'exampleSetting',
    type: 'boolean',
    value: false,
  },
  columns: {
    label: 'Columns',
    type: 'stringList',
    value: ['To Do', 'In Progress', 'In Review', 'Done'] as string[],
    placeholder: 'Add a column…',
  }
} as const satisfies Record<string, FieldDef>

export const DEFAULT_PROJECT_SETTINGS: Record<string, any> = Object.fromEntries(
  Object.entries(PROJECT_SETTINGS).map(([key, def]) => [key, def.value]),
)
