import { and, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { projects } from '../db/schema/projects.ts'
import { teams } from '../db/schema/teams.ts'
import { users } from '../db/schema/users.ts'
import { projectMembers, type AssignableProjectRole } from '../db/schema/projectMembers.ts'
import { projectTeams } from '../db/schema/projectTeams.ts'
import { teamMembers, ROLE, type Role } from '../db/schema/teamMembers.ts'
import type { ProjectMemberDetails, ProjectWithRole } from '../db/schema/relations.ts'
import { isSuperAdmin } from './admin.ts'
import {getUserSetting} from "../routes/util";

// The type of `tx`, the object you get inside db.transaction((tx) => ...).
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Anything we can run queries on: the normal db, or a transaction.
type DbOrTx = typeof db | Tx

// When a team is added to a project, its members' existing team roles are used
// as the initial project roles where compatible. Team 'admin' cannot map to
// project 'admin' (that is reserved for the owner), so it falls back to the
// closest operational role, project manager.
const TEAM_TO_PROJECT_ROLE: Record<Role, AssignableProjectRole> = {
  [ROLE.ADMIN]: ROLE.PROJECT_MANAGER,
  [ROLE.PROJECT_MANAGER]: ROLE.PROJECT_MANAGER,
  [ROLE.SENIOR_DEVELOPER]: ROLE.SENIOR_DEVELOPER,
  [ROLE.DEVELOPER]: ROLE.DEVELOPER,
}

/**
 * The user's role in the project, or undefined if they have no access.
 * The project owner is always the single Admin; memberships never grant Admin.
 */
export function getProjectRole(projectId: string, userId: string | undefined): Role | undefined {
  if (!userId) return undefined
  const project = db
    .select({ ownerId: projects.ownerId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .get()
    if (!project) return undefined

    if (isSuperAdmin(userId)) return ROLE.ADMIN

    if (project.ownerId === userId) return ROLE.ADMIN

  return db
    .select({ role: projectMembers.role })
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
    .get()?.role
}

/** The project if it exists, plus the acting user's role (undefined = no access). */
export function getProjectWithRole(projectId: string, userId: string) {
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
  if (!project) return undefined
  return { ...project, role: getProjectRole(projectId, userId) }
}

/** Every project the user owns or is a member of, with their role in each. */
export function listProjectsForUser(userId: string): ProjectWithRole[] {
    if (isSuperAdmin(userId)) {
        return db
            .select()
            .from(projects)
            .all()
            .map((project) => ({
                ...project,
                role: ROLE.ADMIN,
            }))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    }

  const owned = db.select().from(projects).where(eq(projects.ownerId, userId)).all()
  const withRoles: ProjectWithRole[] = owned.map((p) => ({ ...p, role: ROLE.ADMIN }))

  const shared = db
    .select({ project: projects, role: projectMembers.role })
    .from(projectMembers)
    .innerJoin(projects, eq(projects.id, projectMembers.projectId))
    .where(eq(projectMembers.userId, userId))
    .all()

  // The owner wins when a project appears in both lists (robust against legacy
  // rows where an owner is also recorded as a member).
  const seen = new Set(withRoles.map((p) => p.id))
  for (const { project, role } of shared) {
    if (!seen.has(project.id)) withRoles.push({ ...project, role })
  }

  return withRoles.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

/** All project members: the owner (role admin, isOwner) first, then member rows. */
export function getProjectMembers(projectId: string): ProjectMemberDetails[] {
  const project = db
    .select({ ownerId: projects.ownerId, ownerCreatedAt: projects.createdAt })
    .from(projects)
    .where(eq(projects.id, projectId))
    .get()
  if (!project) return []

  const owner = db
    .select({
      userId: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, project.ownerId))
    .get()

  const rows = db
    .select({
      userId: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      role: projectMembers.role,
      addedAt: projectMembers.addedAt,
    })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(eq(projectMembers.projectId, projectId))
    .orderBy(projectMembers.addedAt)
    .all()

  const details: ProjectMemberDetails[] = []
  if (owner) {
    details.push({
      ...owner,
      role: ROLE.ADMIN,
      addedAt: project.ownerCreatedAt,
      isOwner: true,
    })
  }
  for (const row of rows) {
    if (row.userId === project.ownerId) continue // owner row already present
    details.push({ ...row, isOwner: false })
  }
  return details
}

/** The teams currently associated with the project. */
export function getProjectTeams(projectId: string) {
  return db
    .select({
      id: teams.id,
      title: teams.title,
      description: teams.description,
      ownerId: teams.ownerId,
      createdAt: teams.createdAt,
      addedAt: projectTeams.addedAt,
    })
    .from(projectTeams)
    .innerJoin(teams, eq(teams.id, projectTeams.teamId))
    .where(eq(projectTeams.projectId, projectId))
    .orderBy(projectTeams.addedAt)
    .all()
}

/** The team's current membership rows (for snapshotting). */
function getTeamMemberRows(conn: DbOrTx, teamId: string) {
  return conn
    .select({ userId: teamMembers.userId, role: teamMembers.role })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, teamId))
    .all()
}

export type AddedTeamMember = { userId: string; role: AssignableProjectRole }

/**
 * Snapshot-add a team to a project: the team's CURRENT members become project
 * members once, with roles from `roleOverrides` or the mapped team role.
 * Existing project members keep their roles. Permission checks (manage_teams,
 * actor's team membership) are the caller's job.
 */
export async function addTeamToProject(
  conn: DbOrTx,
  projectId: string,
  ownerId: string,
  teamId: string,
  roleOverrides: Record<string, AssignableProjectRole> = {},
): AddedTeamMember[] {
  conn.insert(projectTeams).values({ projectId, teamId }).onConflictDoNothing().run()

  const added: AddedTeamMember[] = []
  for (const row of getTeamMemberRows(conn, teamId)) {
    if (row.userId === ownerId) continue // the owner is already the Admin
    if (!await getUserSetting(row.userId, "canBeAddedToProjects")) continue
    const role = roleOverrides[row.userId] ?? TEAM_TO_PROJECT_ROLE[row.role]
    const inserted = conn
      .insert(projectMembers)
      .values({ projectId, userId: row.userId, role })
      .onConflictDoNothing()
      .returning()
      .get()
    if (inserted) added.push({ userId: row.userId, role })
  }
  return added
}

export type InviteResult = 'added' | 'already_member'

/** Add an individual registered user to a project. Permission checks are the caller's job. */
export function inviteProjectMember(
  projectId: string,
  ownerId: string,
  userId: string,
  role: AssignableProjectRole,
): InviteResult {
  if (ownerId === userId) return 'already_member' // the owner is already the Admin

  const inserted = db
    .insert(projectMembers)
    .values({ projectId, userId, role })
    .onConflictDoNothing()
    .returning()
    .get()
  return inserted ? 'added' : 'already_member'
}

export type UpdateMemberRoleResult = 'updated' | 'not_member'

/** Change a member's project role. Permission checks are the caller's job. */
export function updateProjectMemberRole(
  projectId: string,
  userId: string,
  role: AssignableProjectRole,
): UpdateMemberRoleResult {
  const updated = db
    .update(projectMembers)
    .set({ role })
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
    .returning()
    .get()
  return updated ? 'updated' : 'not_member'
}

export type RemoveProjectMemberResult = 'removed' | 'not_member' | 'is_owner'

/** Remove a member's project access. The owner (Admin) can never be removed. */
export function removeProjectMember(projectId: string, userId: string): RemoveProjectMemberResult {
  return db.transaction((tx) => {
    const project = tx
      .select({ ownerId: projects.ownerId })
      .from(projects)
      .where(eq(projects.id, projectId))
      .get()
    if (!project) return 'not_member'
    if (project.ownerId === userId) return 'is_owner'

    const where = and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId))
    const member = tx.select({ userId: projectMembers.userId }).from(projectMembers).where(where).get()
    if (!member) return 'not_member'

    tx.delete(projectMembers).where(where).run()
    return 'removed'
  })
}

export type RemoveProjectTeamResult = 'removed' | 'not_found'

/**
 * Remove a team association from a project. This only deletes the association;
 * snapshot project memberships are preserved (they may also come from other
 * teams or individual invitations), so authorised users remove members
 * explicitly with removeProjectMember.
 */
export function removeProjectTeam(projectId: string, teamId: string): RemoveProjectTeamResult {
  const deleted = db
    .delete(projectTeams)
    .where(and(eq(projectTeams.projectId, projectId), eq(projectTeams.teamId, teamId)))
    .returning()
    .get()
  return deleted ? 'removed' : 'not_found'
}

export type ProjectCandidateResult =
  | { status: 'found'; user: { userId: string; firstName: string; lastName: string; email: string } }
  | { status: 'not_found' }
  | { status: 'already_member' }

/** Look up a registered user to invite by their exact email. */
export function findProjectCandidate(projectId: string, email: string): ProjectCandidateResult {
  const user = db
    .select({
      userId: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
    })
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()))
    .get()
  if (!user) return { status: 'not_found' }

  if (getProjectRole(projectId, user.userId)) return { status: 'already_member' }

  return { status: 'found', user }
}
