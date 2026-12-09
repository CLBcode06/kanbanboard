import { sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
import type { FieldDef, SettingsValues } from '../../types/settings.ts'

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
  overdueColour: {
    label: 'Overdue Card Colour',
    type: 'colour',
    value: '#ef4444',
  },
  urgentColour: {
    label: 'Urgent Due Date Card Colour',
    type: 'colour',
    value: '#f97316',
  },
  soonColour: {
    label: 'Soon Due Date Card Colour',
    type: 'colour',
    value: '#eab308',
  },
  normalColour: {
    label: 'Normal Due Date Card Colour',
    type: 'colour',
    value: '#22c55e',
  },
  noneColour: {
    label: 'No Due Date Card Colour',
    type: 'colour',
    value: '#cbd5e1',
  },
  columns: {
    label: 'Columns',
    type: 'stringList',
    value: ['To Do', 'In Progress', 'In Review', 'Done'] as string[],
    placeholder: 'Add a column…',
  },
} as const satisfies Record<string, FieldDef>

export const DEFAULT_PROJECT_SETTINGS: SettingsValues = Object.fromEntries(
  Object.entries(PROJECT_SETTINGS).map(([key, def]) => [key, def.value]),
)
