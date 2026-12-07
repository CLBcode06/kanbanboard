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
  exampleSetting: {
    label: 'exampleSetting',
    type: 'boolean',
    value: false,
  },
} as const satisfies Record<string, FieldDef>

export const DEFAULT_PROJECT_SETTINGS: SettingsValues = Object.fromEntries(
  Object.entries(PROJECT_SETTINGS).map(([key, def]) => [key, def.value]),
)
