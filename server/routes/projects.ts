import { Router } from 'express'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.ts'
import { anchorLinks, columns, issues, projects, teams, types } from '../db/schema/index.ts'
import { teamMembers } from '../db/schema/teamMembers.ts'
import {
  PROJECT_ASSIGNABLE_ROLE_VALUES,
  type AssignableProjectRole,
} from '../db/schema/projectMembers.ts'
import { createDefaultAnchorLinks } from '../services/anchorLinks.ts'
import { requireSession } from '../middleware/requireSession.ts'
import {
  addTeamToProject,
  findProjectCandidate,
  getProjectMembers,
  getProjectRole,
  getProjectTeams,
  getProjectWithRole,
  inviteProjectMember,
  listProjectsForUser,
  removeProjectMember,
  removeProjectTeam,
  updateProjectMemberRole,
} from '../services/projectMembers.ts'
import { can, PROJECT_PERMISSIONS, permissionsFor } from '../services/projectPermissions.ts'
import { ROLE, type Role } from '../db/schema/teamMembers.ts'
import { users } from '../db/schema/users.ts'
import { isSuperAdmin } from '../services/admin.ts'

const DEFAULT_COLUMNS = [
  { name: 'To Do', position: 0 },
  { name: 'In Progress', position: 1 },
  { name: 'In Review', position: 2 },
  { name: 'Done', position: 3 },
]

const DEFAULT_TYPES = [
  { title: 'Feature', colourHex: 0x3b82f6 },
  { title: 'Bug', colourHex: 0xef4444 },
]

export const projectsRouter = Router()

// Every project route requires a valid session. requireSession verifies the
// Bearer token and attaches the authenticated user's ID to req.userId.
projectsRouter.use(requireSession)

// The project roles that may be assigned to members through the API.
const assignableRoleSchema = z.enum(PROJECT_ASSIGNABLE_ROLE_VALUES)

const projectIdParams = z.object({ projectId: z.string().uuid() })
const memberParams = z.object({ projectId: z.string().uuid(), userId: z.string().uuid() })
const teamParams = z.object({ projectId: z.string().uuid(), teamId: z.string().uuid() })

const createProjectBody = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(100),
  teamId: z.string().uuid().optional(),
  // Role overrides for the selected team's members. The backend snapshots the
  // team's REAL current membership; these only map roles onto those users.
  members: z
    .array(z.object({ userId: z.string().uuid(), role: assignableRoleSchema }))
    .max(200)
    .optional(),
})

const renameProjectBody = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(100),
})

const addTeamBody = z.object({
  teamId: z.string().uuid(),
  members: z
    .array(z.object({ userId: z.string().uuid(), role: assignableRoleSchema }))
    .max(200)
    .optional(),
})

const addMemberBody = z.object({
  userId: z.string().uuid(),
  role: assignableRoleSchema,
})

const updateMemberBody = z.object({
  role: assignableRoleSchema,
})

const candidateQuery = z.object({
  email: z.string().trim().email().max(254),
})

/** The acting user's project role for a permission check, or undefined if not a member. */
function actorRole(projectId: string, actorId: string | undefined): Role | undefined {
  if (!actorId) return undefined
  return getProjectRole(projectId, actorId)
}

// True if every overridden user is currently a member of the team. Used to
// reject role overrides that were picked from an out-of-date member list.
function overridesMatchTeam(teamId: string, overrideUserIds: Iterable<string>): boolean {
  const teamRows = db
    .select({ userId: teamMembers.userId })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, teamId))
    .all()
  const teamUserIds = new Set(teamRows.map((row) => row.userId))
  for (const id of overrideUserIds) {
    if (!teamUserIds.has(id)) return false
  }
  return true
}

// ---------------------------------------------------------------------------
// Listing
// ---------------------------------------------------------------------------

// List every project the authenticated user owns or is a member of, with their
// role in each. Anonymous visitors are rejected here; the public Projects page
// simply never calls this endpoint while signed out.
projectsRouter.get('/', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  return res.json(listProjectsForUser(userId))
})

// ---------------------------------------------------------------------------
// Create (optionally with a team snapshot)
// ---------------------------------------------------------------------------

// Create a project for the authenticated user, who becomes its single Admin
// (owner). Optionally snapshot-add a team's current members with per-member
// role overrides, all inside one transaction.
projectsRouter.post('/', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const parsed = createProjectBody.safeParse(req.body)
  if (!parsed.success) {
    // Keeps the original create-endpoint error contract.
    return res.status(400).json({ error: 'Project name is required' })
  }
  const { name, teamId, members: roleOverrides } = parsed.data

  if (teamId) {
    const team = db.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).get()

    if (!team) {
      return res.status(404).json({ error: 'Team not found' })
    }

    // Normal users must belong to the team.
    // Global admins can add any existing team.
    if (!isSuperAdmin(userId)) {
      const creatorTeamMembership = db
        .select({ role: teamMembers.role })
        .from(teamMembers)
        .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
        .get()

      if (!creatorTeamMembership) {
        return res.status(403).json({ error: 'You are not a member of this team' })
      }
    }
  }

  try {
    const created = db.transaction((tx) => {
      const [newProject] = tx.insert(projects).values({ name, ownerId: userId }).returning().all()

      tx.insert(columns)
        .values(
          DEFAULT_COLUMNS.map((col) => ({
            name: col.name,
            position: col.position,
            projectId: newProject.id,
          })),
        )
        .run()

      tx.insert(types)
        .values(
          DEFAULT_TYPES.map((type) => ({
            title: type.title,
            colourHex: type.colourHex,
            projectId: newProject.id,
          })),
        )
        .run()

      createDefaultAnchorLinks(tx, newProject.id).all()

      let members: { userId: string; role: AssignableProjectRole }[] = []
      if (teamId) {
        // Snapshot the team's current members. Role overrides may only target
        // users who are actually in the team right now; anything else means
        // the team changed since the form was shown.
        const teamRows = tx
          .select({ userId: teamMembers.userId })
          .from(teamMembers)
          .where(eq(teamMembers.teamId, teamId))
          .all()
        const teamUserIds = new Set(teamRows.map((row) => row.userId))

        const overrides = new Map((roleOverrides ?? []).map((m) => [m.userId, m.role]))
        for (const overrideUserId of overrides.keys()) {
          if (!teamUserIds.has(overrideUserId)) {
            throw new TeamChangedError(overrideUserId)
          }
        }

        members = addTeamToProject(tx, newProject.id, userId, teamId, Object.fromEntries(overrides))
      }

      return { project: newProject, members }
    })

    return res.status(201).json({
      ...created.project,
      role: ROLE.ADMIN,
      members: created.members,
    })
  } catch (e) {
    if (e instanceof TeamChangedError) {
      return res.status(409).json({
        error:
          'The selected team has changed since it was displayed. Review the updated members and try again.',
      })
    }
    console.error(e)
    return res.status(500).json({ error: 'Something went wrong' })
  }
})

// Thrown inside the create transaction when a submitted role override targets
// a user who is no longer a member of the selected team.
class TeamChangedError extends Error {}

// ---------------------------------------------------------------------------
// Detail / edit / delete
// ---------------------------------------------------------------------------

// Get a single project and its sorted columns for the Kanban board. Only
// project members (any role) may view it; everyone else gets the same 404 as
// a missing project, so a project's existence is never leaked.
projectsRouter.get('/:projectId', async (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const project = getProjectWithRole(projectId, userId)
  if (!project || !project.role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const withBoard = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
    with: {
      anchorLinks: {
        orderBy: [asc(anchorLinks.position)],
      },
      columns: {
        orderBy: [asc(columns.position)],
        with: {
          issues: {
            orderBy: [asc(issues.position)],
            // Include the assignee's public profile so the board's search
            // matches assignee names without a separate request.
            with: { assignee: { columns: { password: false } } },
          },
        },
      },
    },
  })

  res.json({ ...withBoard, role: project.role })
})

// Rename a project. Admin or Project Manager only.
projectsRouter.patch('/:projectId', async (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const parsed = renameProjectBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Project name is required' })
  }

  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.EDIT_PROJECT)) {
    return res.status(403).json({ error: 'You are not allowed to edit this project' })
  }

  const [updated] = await db
    .update(projects)
    .set({ name: parsed.data.name })
    .where(eq(projects.id, projectId))
    .returning()

  res.json({ ...updated, role })
})

// Delete a project. Admin (the owner) only — Project Managers cannot delete.
projectsRouter.delete('/:projectId', async (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.DELETE_PROJECT)) {
    return res.status(403).json({ error: 'Only the project Admin can delete this project' })
  }

  await db.delete(projects).where(eq(projects.id, projectId))
  res.status(204).send()
})

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

// All project members (owner first, Admin locked). Any member can view.
projectsRouter.get('/:projectId/members', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  res.json(getProjectMembers(projectId))
})

// Look up a registered user to invite by exact email. Admin/PM only.
projectsRouter.get('/:projectId/candidates', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.MANAGE_MEMBERS)) {
    return res.status(403).json({ error: 'You are not allowed to manage project members' })
  }

  const query = candidateQuery.safeParse(req.query)
  if (!query.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }

  const result = findProjectCandidate(projectId, query.data.email)
  if (result.status === 'not_found') {
    return res.status(404).json({ error: 'No user with that email' })
  }
  if (result.status === 'already_member') {
    return res.status(409).json({ error: 'Already a member of this project' })
  }

  res.json(result.user)
})

// Invite an individual registered user. Admin/PM only; Admin is never assignable.
projectsRouter.post('/:projectId/members', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.MANAGE_MEMBERS)) {
    return res.status(403).json({ error: 'You are not allowed to manage project members' })
  }

  const parsed = addMemberBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }

  const project = db
    .select({ ownerId: projects.ownerId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .get()
  if (!project) {
    return res.status(404).json({ error: 'Project not found' })
  }
  const invitedUser = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, parsed.data.userId))
    .get()
  if (!invitedUser) {
    return res.status(404).json({ error: 'No user with that id' })
  }

  const result = inviteProjectMember(
    projectId,
    project.ownerId,
    parsed.data.userId,
    parsed.data.role,
  )
  if (result === 'already_member') {
    return res.status(409).json({ error: 'Already a member of this project' })
  }

  res.status(201).json(getProjectMembers(projectId))
})

// Change a member's project role. Admin/PM only; the owner (Admin) is untouchable
// and the Admin role is never assignable.
projectsRouter.patch('/:projectId/members/:userId', (req, res) => {
  const actingUserId = req.userId
  if (!actingUserId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const params = memberParams.safeParse(req.params)
  if (!params.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }
  const { projectId, userId: targetUserId } = params.data

  const role = actorRole(projectId, actingUserId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.MANAGE_MEMBERS)) {
    return res.status(403).json({ error: 'You are not allowed to manage project members' })
  }

  const parsed = updateMemberBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }

  const project = db
    .select({ ownerId: projects.ownerId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .get()
  if (!project) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (project.ownerId === targetUserId) {
    return res.status(403).json({ error: 'The project Admin cannot be changed or demoted' })
  }

  const result = updateProjectMemberRole(projectId, targetUserId, parsed.data.role)
  if (result === 'not_member') {
    return res.status(404).json({ error: 'That user is not a member of this project' })
  }

  res.json(getProjectMembers(projectId))
})

// Remove a member's project access. Admin/PM only; the owner cannot be removed.
projectsRouter.delete('/:projectId/members/:userId', (req, res) => {
  const actingUserId = req.userId
  if (!actingUserId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const params = memberParams.safeParse(req.params)
  if (!params.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }
  const { projectId, userId: targetUserId } = params.data

  const role = actorRole(projectId, actingUserId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.MANAGE_MEMBERS)) {
    return res.status(403).json({ error: 'You are not allowed to manage project members' })
  }

  const result = removeProjectMember(projectId, targetUserId)
  if (result === 'not_member') {
    return res.status(404).json({ error: 'That user is not a member of this project' })
  }
  if (result === 'is_owner') {
    return res.status(403).json({ error: 'The project Admin cannot be removed' })
  }

  res.status(204).send()
})

// ---------------------------------------------------------------------------
// Team associations
// ---------------------------------------------------------------------------

// Teams currently associated with the project. Any member can view.
projectsRouter.get('/:projectId/teams', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  res.json(getProjectTeams(projectId))
})

// Snapshot-add a team to an existing project. Admin/PM only; the actor must be
// a member of the team they are adding.
projectsRouter.post('/:projectId/teams', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.MANAGE_TEAMS)) {
    return res.status(403).json({ error: 'You are not allowed to manage project teams' })
  }

  const parsed = addTeamBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }
  const { teamId, members: roleOverrides } = parsed.data

  const project = db
    .select({ ownerId: projects.ownerId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .get()
  if (!project) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const team = db.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).get()

  if (!team) {
    return res.status(404).json({ error: 'Team not found' })
  }

  // Normal users must belong to the team.
  // Global admins can add any existing team.
  if (!isSuperAdmin(userId)) {
    const actorTeamMembership = db
      .select({ role: teamMembers.role })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
      .get()

    if (!actorTeamMembership) {
      return res.status(403).json({ error: 'You are not a member of this team' })
    }
  }

  // Snapshot: only the team's CURRENT members are added. Role overrides may
  // only target users who are actually in the team right now.
  const overrides = new Map((roleOverrides ?? []).map((m) => [m.userId, m.role]))
  if (!overridesMatchTeam(teamId, overrides.keys())) {
    return res.status(409).json({
      error:
        'The selected team has changed since it was displayed. Review the updated members and try again.',
    })
  }

  const added = addTeamToProject(
    db,
    projectId,
    project.ownerId,
    teamId,
    Object.fromEntries(overrides),
  )

  res
    .status(201)
    .json({ added, members: getProjectMembers(projectId), teams: getProjectTeams(projectId) })
})

// Remove a team association. Admin/PM only. Existing snapshot memberships are
// preserved (members must be removed explicitly).
projectsRouter.delete('/:projectId/teams/:teamId', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const params = teamParams.safeParse(req.params)
  if (!params.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }
  const { projectId, teamId } = params.data

  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.MANAGE_TEAMS)) {
    return res.status(403).json({ error: 'You are not allowed to manage project teams' })
  }

  const result = removeProjectTeam(projectId, teamId)
  if (result === 'not_found') {
    return res.status(404).json({ error: 'That team is not associated with this project' })
  }

  res.status(204).send()
})

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

// The authenticated user's role and permission list for this project. Any
// member can call this; non-members get 404 like every other detail route.
projectsRouter.get('/:projectId/permissions', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = projectIdParams.safeParse(req.params).data ?? { projectId: '' }
  const role = actorRole(projectId, userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  res.json({ role, permissions: permissionsFor(role) })
})
