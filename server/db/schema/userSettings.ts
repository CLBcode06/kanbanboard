import { sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
import { users } from './users.ts'
import type { FieldDef, SettingsValues } from '../../types/settings.ts'

export const userSettings = sqliteTable('user_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  settings: text('settings', { mode: 'json' })
    .$type<Partial<SettingsValues>>()
    .notNull()
    .default(sql`'{}'`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`)
    .$onUpdate(() => sql`CURRENT_TIMESTAMP`),
})

export type UserSettings = typeof userSettings.$inferSelect

export const USER_SETTINGS = {
  canBeAddedToTeams: {
    label: 'Can Be Added To Teams',
    type: 'boolean',
    value: true,
  },
  canBeAddedToProjects: {
    label: 'Can Be Added To Projects',
    type: 'boolean',
    value: true,
  },
} as const satisfies Record<string, FieldDef>

export const DEFAULT_USER_SETTINGS: SettingsValues = Object.fromEntries(
  Object.entries(USER_SETTINGS).map(([key, def]) => [key, def.value]),
)
