import { sql } from 'drizzle-orm'
import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { projects } from './projects.ts'
import { users } from './users.ts'
import { ROLE, ROLE_VALUES } from './teamMembers.ts'

// The project roles a member may be assigned through the UI/API. Admin is
// deliberately excluded: the project owner IS the single Admin, derived from
// projects.ownerId, and the Admin role can never be granted to another member.
export const PROJECT_ASSIGNABLE_ROLES = [
  ROLE.PROJECT_MANAGER,
  ROLE.SENIOR_DEVELOPER,
  ROLE.DEVELOPER,
] as const

export type AssignableProjectRole = (typeof PROJECT_ASSIGNABLE_ROLES)[number]

// Mutable copy for zod enums (zod requires a mutable tuple type).
export const PROJECT_ASSIGNABLE_ROLE_VALUES = [...PROJECT_ASSIGNABLE_ROLES] as [
  AssignableProjectRole,
  ...AssignableProjectRole[],
]

// Explicit, snapshot-based project membership. Team membership is never used
// directly for project authorisation; adding a team to a project copies its
// current members into this table once, and future team changes do not
// propagate. The composite primary key prevents duplicate membership records.
export const projectMembers = sqliteTable(
  'project_members',
  {
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ROLE_VALUES }).notNull().default(ROLE.DEVELOPER),
    addedAt: text('added_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.userId] })],
)

export type ProjectMember = typeof projectMembers.$inferSelect
export type NewProjectMember = typeof projectMembers.$inferInsert
