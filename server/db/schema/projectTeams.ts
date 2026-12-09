import { sql } from 'drizzle-orm'
import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { projects } from './projects.ts'
import { teams } from './teams.ts'

// Records which teams have been explicitly added to a project. It is a
// historical association only: it does NOT authorise access. Project access
// comes exclusively from the snapshot membership rows in project_members.
export const projectTeams = sqliteTable(
  'project_teams',
  {
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    teamId: text('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    addedAt: text('added_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.teamId] })],
)

export type ProjectTeam = typeof projectTeams.$inferSelect
export type NewProjectTeam = typeof projectTeams.$inferInsert
