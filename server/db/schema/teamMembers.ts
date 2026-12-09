import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
import { teams } from './teams.ts'
import { users } from './users.ts'

export const ROLE = {
  DEVELOPER: 'developer',
  SENIOR_DEVELOPER: 'senior_developer',
  PROJECT_MANAGER: 'project_manager',
  ADMIN: 'admin',
} as const

export type Role = (typeof ROLE)[keyof typeof ROLE]

export const ROLE_VALUES = Object.values(ROLE) as [Role, ...Role[]]

export const teamMembers = sqliteTable(
  'team_members',
  {
    teamId: text('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ROLE_VALUES }).notNull().default(ROLE.DEVELOPER),
    joinedAt: text('joined_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [primaryKey({ columns: [table.teamId, table.userId] })],
)
