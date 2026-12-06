// All relations live here so the table files never import each other in a circle.
import { relations } from 'drizzle-orm'
import { columns } from './columns.ts'
import { projects } from './projects.ts'
import { issues } from './issues.ts'
import { types } from './types.ts'
// import { icons } from './icons.ts'
import { teams } from './teams.ts'
import type { Role } from './teamMembers.ts'
import { projectMembers } from './projectMembers.ts'
import { projectTeams } from './projectTeams.ts'
import { sessions } from './sessions.ts'
import { users } from './users.ts'
import { anchorLinks } from './anchorLinks.ts'
import { issueBlockers } from './issueBlockers.ts'

export const usersRelations = relations(users, ({ many }) => ({
  // posts: many(posts),
  sessions: many(sessions),
}))

// export const postsRelations = relations(posts, ({ one }) => ({
//   author: one(users, { fields: [posts.authorId], references: [users.id] }),
// }))

export const projectsRelations = relations(projects, ({ many }) => ({
  columns: many(columns),
  anchorLinks: many(anchorLinks),
  members: many(projectMembers),
  teams: many(projectTeams),
}))

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, { fields: [projectMembers.projectId], references: [projects.id] }),
  user: one(users, { fields: [projectMembers.userId], references: [users.id] }),
}))

export const projectTeamsRelations = relations(projectTeams, ({ one }) => ({
  project: one(projects, { fields: [projectTeams.projectId], references: [projects.id] }),
  team: one(teams, { fields: [projectTeams.teamId], references: [teams.id] }),
}))

export const anchorLinksRelations = relations(anchorLinks, ({ one }) => ({
  project: one(projects, { fields: [anchorLinks.projectId], references: [projects.id] }),
}))

export const columnsRelations = relations(columns, ({ one, many }) => ({
  project: one(projects, { fields: [columns.projectId], references: [projects.id] }),
  issues: many(issues),
}))

export const issuesRelations = relations(issues, ({ one, many }) => ({
  column: one(columns, { fields: [issues.columnId], references: [columns.id] }),
  type: one(types, { fields: [issues.typeId], references: [types.id] }),
  assignee: one(users, { fields: [issues.assigneeId], references: [users.id] }),
  // Rows where this issue is the blocker → the issues it blocks.
  blocks: many(issueBlockers, { relationName: 'blocker' }),
  // Rows where this issue is the one being blocked → the issues blocking it.
  blockedBy: many(issueBlockers, { relationName: 'blocked' }),
}))

export const issueBlockersRelations = relations(issueBlockers, ({ one }) => ({
  blocker: one(issues, {
    fields: [issueBlockers.blockerId],
    references: [issues.id],
    relationName: 'blocker',
  }),
  blocked: one(issues, {
    fields: [issueBlockers.blockedId],
    references: [issues.id],
    relationName: 'blocked',
  }),
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}))

// Combined types for queries that use `with: { ... }`
export type ProjectWithColumns = typeof projects.$inferSelect & {
  columns: (typeof columns.$inferSelect)[]
}
export type ColumnWithProject = typeof columns.$inferSelect & {
  project: typeof projects.$inferSelect
}
// A team as seen in "my teams": the team plus the current user's role in it.
export type TeamSummary = typeof teams.$inferSelect & { role: Role }
// A team member as returned by the API (user details without the password).
export type TeamMemberDetails = {
  userId: string
  firstName: string
  lastName: string
  email: string
  role: Role
  joinedAt: string
}
export type TeamWithMembers = typeof teams.$inferSelect & { members: TeamMemberDetails[] }
export type ColumnWithIssues = typeof columns.$inferSelect & {
  issues: (typeof issues.$inferSelect)[]
}
// A project member as returned by the API (user details without the password).
// isOwner marks the project's single Admin (the owner); role is always 'admin'
// for that row.
export type ProjectMemberDetails = {
  userId: string
  firstName: string
  lastName: string
  email: string
  role: Role
  addedAt: string
  isOwner: boolean
}
// A project as returned by the listing/detail endpoints: the project plus the
// authenticated user's role in it.
export type ProjectWithRole = typeof projects.$inferSelect & { role: Role }
// A team associated with a project.
export type ProjectTeamDetails = typeof teams.$inferSelect & { addedAt: string }
