import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { resetDb } from '../test/testDb.ts'
import { startAuthedTestServer } from '../test/authedTestApp.ts'

// Swap the real database file for an in-memory one
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startAuthedTestServer>>

beforeAll(async () => {
  api = await startAuthedTestServer()
})

afterAll(async () => {
  await api.close()
})

beforeEach(() => {
  resetDb()
})

const ada = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  password: 'pw-ada',
}

const grace = {
  firstName: 'Grace',
  lastName: 'Hopper',
  email: 'grace@example.com',
  password: 'pw-grace',
}

const linus = {
  firstName: 'Linus',
  lastName: 'Torvalds',
  email: 'linus@example.com',
  password: 'pw-linus',
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` }
}

// Register a real user and log in through the real auth endpoint.
async function registerAndLogin(user: typeof ada) {
  const { json: registered } = await api.post('/api/users', user)
  const res = await api.post('/api/auth/login', {
    email: user.email,
    password: user.password,
  })
  return { userId: registered.id as string, token: res.json.token as string }
}

async function createTeam(token: string, title: string) {
  const res = await api.post(
    '/api/teams',
    { title, description: `${title} description` },
    bearer(token),
  )
  return res.json.id as string
}

async function addTeamMember(token: string, teamId: string, userId: string, role: string) {
  await api.post(`/api/teams/${teamId}/members`, { userId, role }, bearer(token))
}

async function createProject(
  token: string,
  body: { name: string; teamId?: string; members?: { userId: string; role: string }[] },
) {
  return api.post('/api/projects', body, bearer(token))
}

async function projectColumns(token: string, projectId: string) {
  const res = await api.get(`/api/columns/${projectId}`, bearer(token))
  return res.json as { id: string; name: string }[]
}

/** The first default issue type of the project (real FK-compatible id). */
async function projectTypeId(projectId: string) {
  const { db } = await import('../db/index.ts')
  const { types } = await import('../db/schema/index.ts')
  const row = db.select({ id: types.id }).from(types).where(eq(types.projectId, projectId)).get()
  return row?.id as string
}

async function createIssue(token: string, columnId: string, name: string, typeId: string) {
  return api.post(
    '/api/issues',
    { name, description: 'desc', context: '', columnId, typeId },
    bearer(token),
  )
}

describe('project membership and teams', () => {
  it('creates a personal project with the creator as the only Admin', async () => {
    const { userId, token } = await registerAndLogin(ada)

    const res = await createProject(token, { name: 'Solo' })

    expect(res.status).toBe(201)
    expect(res.json.ownerId).toBe(userId)
    expect(res.json.role).toBe('admin')
    expect(res.json.members).toEqual([])

    const members = await api.get(`/api/projects/${res.json.id}/members`, bearer(token))
    expect(members.status).toBe(200)
    expect(members.json).toHaveLength(1)
    expect(members.json[0]).toMatchObject({ userId, role: 'admin', isOwner: true })
  })

  it('snapshots the selected team’s current members with mapped team roles', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'senior_developer')
    await addTeamMember(adaAuth.token, teamId, linusAuth.userId, 'admin')

    const res = await createProject(adaAuth.token, { name: 'Board', teamId })
    expect(res.status).toBe(201)

    const membersRes = await api.get(`/api/projects/${res.json.id}/members`, bearer(adaAuth.token))
    expect(membersRes.json).toHaveLength(3)
    const byUser = new Map(
      membersRes.json.map((m: { userId: string; role: string }) => [m.userId, m.role]),
    )
    expect(byUser.get(graceAuth.userId)).toBe('senior_developer')
    expect(byUser.get(graceAuth.userId)).toBe('senior_developer')
    expect(byUser.get(linusAuth.userId)).toBe('project_manager')
  })

  it('applies per-member role overrides on creation', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')

    const res = await createProject(adaAuth.token, {
      name: 'Board',
      teamId,
      members: [{ userId: graceAuth.userId, role: 'project_manager' }],
    })

    expect(res.status).toBe(201)
    const membersRes = await api.get(`/api/projects/${res.json.id}/members`, bearer(adaAuth.token))
    expect(membersRes.json).toHaveLength(2)
    expect(membersRes.json).toContainEqual(
      expect.objectContaining({ userId: graceAuth.userId, role: 'project_manager' }),
    )
  })

  it('does not add the creator twice when they are also a team member', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')

    const res = await createProject(adaAuth.token, { name: 'Board', teamId })
    expect(res.status).toBe(201)

    const membersRes = await api.get(`/api/projects/${res.json.id}/members`, bearer(adaAuth.token))
    expect(membersRes.json).toHaveLength(2)

    const members = await api.get(`/api/projects/${res.json.id}/members`, bearer(adaAuth.token))
    expect(members.json).toHaveLength(2)
    expect(members.json.filter((m: { isOwner: boolean }) => m.isOwner)).toHaveLength(1)
  })

  it('rejects a role override for a user who is not in the team (409)', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')

    const res = await createProject(adaAuth.token, {
      name: 'Board',
      teamId,
      members: [{ userId: linusAuth.userId, role: 'developer' }],
    })

    expect(res.status).toBe(409)
    expect(res.json.error).toContain('team has changed')
  })

  it('refuses to add a team the creator is not a member of', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const teamId = await createTeam(graceAuth.token, 'Foreign')

    const res = await createProject(adaAuth.token, { name: 'Board', teamId })
    expect(res.status).toBe(403)
    expect(res.json.error).toBe('You are not a member of this team')
  })

  it('lists owned and shared projects with the user’s role, without duplicates', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')

    const own = await createProject(adaAuth.token, { name: 'Own' })
    const shared = await createProject(adaAuth.token, {
      name: 'Shared',
      teamId,
      members: [{ userId: graceAuth.userId, role: 'senior_developer' }],
    })

    // Linus is a member of nothing.
    const linusList = await api.get('/api/projects', bearer(linusAuth.token))
    expect(linusList.json).toEqual([])

    // Grace sees only the shared project, with her assigned role.
    const graceList = await api.get('/api/projects', bearer(graceAuth.token))
    expect(graceList.json.map((p: { id: string }) => p.id)).toEqual([shared.json.id])
    expect(graceList.json[0].role).toBe('senior_developer')

    // Ada sees both; her role is admin on both.
    const adaList = await api.get('/api/projects', bearer(adaAuth.token))
    expect(adaList.json.map((p: { name: string }) => p.name).sort()).toEqual(['Own', 'Shared'])
    expect(adaList.json.every((p: { role: string }) => p.role === 'admin')).toBe(true)
    expect(adaList.json.filter((p: { id: string }) => p.id === own.json.id)).toHaveLength(1)
  })

  it('does not grant project access to team members added later (snapshot)', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')

    const project = await createProject(adaAuth.token, { name: 'Board', teamId })

    // Emily… er, Linus joins the team AFTER the project was created.
    await addTeamMember(adaAuth.token, teamId, linusAuth.userId, 'developer')

    const members = await api.get(`/api/projects/${project.json.id}/members`, bearer(adaAuth.token))
    expect(members.json.map((m: { userId: string }) => m.userId)).not.toContain(linusAuth.userId)

    const linusView = await api.get(`/api/projects/${project.json.id}`, bearer(linusAuth.token))
    expect(linusView.status).toBe(404)
  })

  it('adding the same team twice keeps one membership per user', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')

    const project = await createProject(adaAuth.token, { name: 'Board', teamId })

    const again = await api.post(
      `/api/projects/${project.json.id}/teams`,
      { teamId },
      bearer(adaAuth.token),
    )
    expect(again.status).toBe(201)

    const members = await api.get(`/api/projects/${project.json.id}/members`, bearer(adaAuth.token))
    expect(members.json).toHaveLength(2) // owner + Grace, still
  })

  it('adding another team preserves existing members and their roles', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)

    const teamA = await createTeam(adaAuth.token, 'Team A')
    await addTeamMember(adaAuth.token, teamA, graceAuth.userId, 'developer')

    const project = await createProject(adaAuth.token, {
      name: 'Board',
      teamId: teamA,
      members: [{ userId: graceAuth.userId, role: 'project_manager' }],
    })

    const teamB = await createTeam(adaAuth.token, 'Team B')
    await addTeamMember(adaAuth.token, teamB, linusAuth.userId, 'developer')
    await addTeamMember(adaAuth.token, teamB, graceAuth.userId, 'senior_developer')

    const res = await api.post(
      `/api/projects/${project.json.id}/teams`,
      { teamId: teamB },
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(201)

    const members = await api.get(`/api/projects/${project.json.id}/members`, bearer(adaAuth.token))
    const byUser = new Map(
      members.json.map((m: { userId: string; role: string }) => [m.userId, m.role]),
    )
    // Grace's existing project role is preserved, not overwritten by team B.
    expect(byUser.get(graceAuth.userId)).toBe('project_manager')
    expect(byUser.get(linusAuth.userId)).toBe('developer')
  })

  it('changing a team role does not change the project role', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')

    const project = await createProject(adaAuth.token, {
      name: 'Board',
      teamId,
      members: [{ userId: graceAuth.userId, role: 'project_manager' }],
    })

    // Later, Grace's TEAM role changes (the teams API has no role-change
    // endpoint yet, so update the row directly). Her project role must not.
    const { db } = await import('../db/index.ts')
    const { teamMembers } = await import('../db/schema/index.ts')
    db.update(teamMembers)
      .set({ role: 'senior_developer' })
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, graceAuth.userId)))
      .run()

    const members = await api.get(`/api/projects/${project.json.id}/members`, bearer(adaAuth.token))
    const graceRow = members.json.find((m: { userId: string }) => m.userId === graceAuth.userId)
    expect(graceRow.role).toBe('project_manager')
  })

  it('removing a team association keeps existing project memberships', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const teamId = await createTeam(adaAuth.token, 'Core')
    await addTeamMember(adaAuth.token, teamId, graceAuth.userId, 'developer')
    const project = await createProject(adaAuth.token, { name: 'Board', teamId })

    const del = await api.delete(
      `/api/projects/${project.json.id}/teams/${teamId}`,
      bearer(adaAuth.token),
    )
    expect(del.status).toBe(204)

    const teams = await api.get(`/api/projects/${project.json.id}/teams`, bearer(adaAuth.token))
    expect(teams.json).toEqual([])

    // Grace keeps her access; managers remove members explicitly.
    const members = await api.get(`/api/projects/${project.json.id}/members`, bearer(adaAuth.token))
    expect(members.json.map((m: { userId: string }) => m.userId)).toContain(graceAuth.userId)
    const graceView = await api.get(`/api/projects/${project.json.id}`, bearer(graceAuth.token))
    expect(graceView.status).toBe(200)
  })

  it('invites an individual member and prevents duplicate invitations', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const project = await createProject(adaAuth.token, { name: 'Board' })
    const projectId = project.json.id as string

    const candidate = await api.get(
      `/api/projects/${projectId}/candidates?email=grace%40example.com`,
      bearer(adaAuth.token),
    )
    expect(candidate.status).toBe(200)
    expect(candidate.json).toMatchObject({ userId: graceAuth.userId })

    const invite = await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )
    expect(invite.status).toBe(201)
    expect(invite.json.map((m: { userId: string }) => m.userId)).toContain(graceAuth.userId)

    const duplicate = await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'senior_developer' },
      bearer(adaAuth.token),
    )
    expect(duplicate.status).toBe(409)

    const again = await api.get(
      `/api/projects/${projectId}/candidates?email=grace%40example.com`,
      bearer(adaAuth.token),
    )
    expect(again.status).toBe(409) // already a member
  })

  it('rejects the Admin role in invitations and role updates', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const project = await createProject(adaAuth.token, { name: 'Board' })
    const projectId = project.json.id as string

    const invite = await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'admin' },
      bearer(adaAuth.token),
    )
    expect(invite.status).toBe(400)

    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )
    const promote = await api.patch(
      `/api/projects/${projectId}/members/${graceAuth.userId}`,
      { role: 'admin' },
      bearer(adaAuth.token),
    )
    expect(promote.status).toBe(400)
  })

  it('updates member roles and keeps them independent per project', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const projectA = await createProject(adaAuth.token, { name: 'A' })
    const projectB = await createProject(adaAuth.token, { name: 'B' })

    await api.post(
      `/api/projects/${projectA.json.id}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )
    await api.post(
      `/api/projects/${projectB.json.id}/members`,
      { userId: graceAuth.userId, role: 'senior_developer' },
      bearer(adaAuth.token),
    )

    // Grace has different roles in different projects.
    const list = await api.get('/api/projects', bearer(graceAuth.token))
    const byId = new Map(list.json.map((p: { id: string; role: string }) => [p.id, p.role]))
    expect(byId.get(projectA.json.id)).toBe('developer')
    expect(byId.get(projectB.json.id)).toBe('senior_developer')

    const change = await api.patch(
      `/api/projects/${projectA.json.id}/members/${graceAuth.userId}`,
      { role: 'project_manager' },
      bearer(adaAuth.token),
    )
    expect(change.status).toBe(200)

    const after = await api.get('/api/projects', bearer(graceAuth.token))
    const byIdAfter = new Map(after.json.map((p: { id: string; role: string }) => [p.id, p.role]))
    expect(byIdAfter.get(projectA.json.id)).toBe('project_manager')
    expect(byIdAfter.get(projectB.json.id)).toBe('senior_developer')
  })

  it('removing a member revokes their access immediately', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const project = await createProject(adaAuth.token, { name: 'Board' })
    const projectId = project.json.id as string
    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )

    const del = await api.delete(
      `/api/projects/${projectId}/members/${graceAuth.userId}`,
      bearer(adaAuth.token),
    )
    expect(del.status).toBe(204)

    const view = await api.get(`/api/projects/${projectId}`, bearer(graceAuth.token))
    expect(view.status).toBe(404)
  })

  it('the Admin cannot be removed or demoted', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const project = await createProject(adaAuth.token, { name: 'Board' })
    const projectId = project.json.id as string
    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'project_manager' },
      bearer(adaAuth.token),
    )

    const remove = await api.delete(
      `/api/projects/${projectId}/members/${adaAuth.userId}`,
      bearer(graceAuth.token),
    )
    expect(remove.status).toBe(403)

    const demote = await api.patch(
      `/api/projects/${projectId}/members/${adaAuth.userId}`,
      { role: 'developer' },
      bearer(graceAuth.token),
    )
    expect(demote.status).toBe(403)
  })

  it('the permissions endpoint returns the role and its permissions', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const project = await createProject(adaAuth.token, { name: 'Board' })
    const projectId = project.json.id as string

    const adminPerms = await api.get(
      `/api/projects/${projectId}/permissions`,
      bearer(adaAuth.token),
    )
    expect(adminPerms.json.role).toBe('admin')
    expect(adminPerms.json.permissions).toContain('delete_project')

    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )
    const devPerms = await api.get(
      `/api/projects/${projectId}/permissions`,
      bearer(graceAuth.token),
    )
    expect(devPerms.json.role).toBe('developer')
    expect(devPerms.json.permissions).toEqual(['view_project', 'move_issues'])
  })
})

describe('project role permission matrix', () => {
  // Sets up a project owned by Ada, with Grace invited in `graceRole`.
  async function setup(graceRole: string) {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)

    const project = await createProject(adaAuth.token, { name: 'Board' })
    const projectId = project.json.id as string

    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: graceRole },
      bearer(adaAuth.token),
    )

    const columns = await projectColumns(adaAuth.token, projectId)
    const typeId = await projectTypeId(projectId)
    const issue = await createIssue(adaAuth.token, columns[0].id, 'Test issue', typeId)

    return {
      adaAuth,
      graceAuth,
      linusAuth,
      projectId,
      columns,
      typeId,
      issueId: issue.json.id as string,
    }
  }

  it('Admin: can edit, manage and delete the project', async () => {
    const { adaAuth, projectId } = await setup('developer')

    const rename = await api.patch(
      `/api/projects/${projectId}`,
      { name: 'Renamed' },
      bearer(adaAuth.token),
    )
    expect(rename.status).toBe(200)

    const del = await api.delete(`/api/projects/${projectId}`, bearer(adaAuth.token))
    expect(del.status).toBe(204)
  })

  it('Project Manager: full operations but cannot delete, demote the owner or grant Admin', async () => {
    const { adaAuth, graceAuth, linusAuth, projectId } = await setup('project_manager')

    // Can edit project details.
    const rename = await api.patch(
      `/api/projects/${projectId}`,
      { name: 'PM rename' },
      bearer(graceAuth.token),
    )
    expect(rename.status).toBe(200)

    // Can manage members.
    const invite = await api.post(
      `/api/projects/${projectId}/members`,
      { userId: linusAuth.userId, role: 'developer' },
      bearer(graceAuth.token),
    )
    expect(invite.status).toBe(201)

    const change = await api.patch(
      `/api/projects/${projectId}/members/${linusAuth.userId}`,
      { role: 'senior_developer' },
      bearer(graceAuth.token),
    )
    expect(change.status).toBe(200)

    // Cannot delete the project.
    const del = await api.delete(`/api/projects/${projectId}`, bearer(graceAuth.token))
    expect(del.status).toBe(403)

    // Cannot remove or demote the owner.
    const removeOwner = await api.delete(
      `/api/projects/${projectId}/members/${adaAuth.userId}`,
      bearer(graceAuth.token),
    )
    expect(removeOwner.status).toBe(403)

    // Cannot grant Admin to anyone.
    const grantAdmin = await api.patch(
      `/api/projects/${projectId}/members/${linusAuth.userId}`,
      { role: 'admin' },
      bearer(graceAuth.token),
    )
    expect(grantAdmin.status).toBe(400)
  })

  it('Senior Developer: creates/edits/assigns/moves issues but cannot manage the project', async () => {
    const { graceAuth, projectId, columns, typeId, issueId } = await setup('senior_developer')

    // Can edit an existing issue.
    const edit = await api.patch(
      `/api/issues/${issueId}`,
      { name: 'Senior edit' },
      bearer(graceAuth.token),
    )
    expect(edit.status).toBe(200)

    // Can move it to the Done column.
    const move = await api.patch(
      `/api/issues/${issueId}`,
      { columnId: columns[1].id },
      bearer(graceAuth.token),
    )
    expect(move.status).toBe(200)

    // Revised requirement: Senior Developers can also create issues.
    const create = await createIssue(graceAuth.token, columns[0].id, 'Senior card', typeId)
    expect(create.status).toBe(201)

    // Still cannot edit project details.
    const rename = await api.patch(
      `/api/projects/${projectId}`,
      { name: 'Nope' },
      bearer(graceAuth.token),
    )
    expect(rename.status).toBe(403)

    // Still cannot manage members.
    const members = await api.get(`/api/projects/${projectId}/members`, bearer(graceAuth.token))
    const ownerId = members.json.find((m: { isOwner: boolean }) => m.isOwner).userId
    const remove = await api.delete(
      `/api/projects/${projectId}/members/${ownerId}`,
      bearer(graceAuth.token),
    )
    expect(remove.status).toBe(403)

    // Still cannot delete the project.
    const del = await api.delete(`/api/projects/${projectId}`, bearer(graceAuth.token))
    expect(del.status).toBe(403)
  })

  it('Developer: can move issues, but nothing else', async () => {
    const { graceAuth, projectId, columns, typeId, issueId } = await setup('developer')

    // Can view the project and board.
    const view = await api.get(`/api/projects/${projectId}`, bearer(graceAuth.token))
    expect(view.status).toBe(200)
    const columnView = await api.get(`/api/issues/${columns[0].id}`, bearer(graceAuth.token))
    expect(columnView.status).toBe(200)

    // Can move the issue between columns (columnId + position only).
    const move = await api.patch(
      `/api/issues/${issueId}`,
      { columnId: columns[1].id, position: 0 },
      bearer(graceAuth.token),
    )
    expect(move.status).toBe(200)

    // Cannot smuggle other fields into a movement request.
    const smuggle = await api.patch(
      `/api/issues/${issueId}`,
      { columnId: columns[0].id, name: 'Sneaky edit' },
      bearer(graceAuth.token),
    )
    expect(smuggle.status).toBe(403)

    const assignAttempt = await api.patch(
      `/api/issues/${issueId}`,
      { assigneeId: graceAuth.userId },
      bearer(graceAuth.token),
    )
    expect(assignAttempt.status).toBe(403)

    // Cannot create issues.
    const create = await createIssue(graceAuth.token, columns[0].id, 'Nope', typeId)
    expect(create.status).toBe(403)

    // Cannot delete issues.
    const delIssue = await api.delete(`/api/issues/${issueId}`, bearer(graceAuth.token))
    expect(delIssue.status).toBe(403)

    // Cannot edit project details.
    const rename = await api.patch(
      `/api/projects/${projectId}`,
      { name: 'Nope' },
      bearer(graceAuth.token),
    )
    expect(rename.status).toBe(403)

    // Cannot manage members or teams.
    const manage = await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(graceAuth.token),
    )
    expect(manage.status).toBe(403)

    // Cannot delete the project.
    const delProject = await api.delete(`/api/projects/${projectId}`, bearer(graceAuth.token))
    expect(delProject.status).toBe(403)
  })

  it('authenticated non-members get 404s and cannot touch anything', async () => {
    const { linusAuth, projectId, columns, issueId } = await setup('developer')

    expect((await api.get(`/api/projects/${projectId}`, bearer(linusAuth.token))).status).toBe(404)
    expect(
      (await api.get(`/api/projects/${projectId}/members`, bearer(linusAuth.token))).status,
    ).toBe(404)
    expect((await api.get(`/api/issues/${columns[0].id}`, bearer(linusAuth.token))).status).toBe(
      404,
    )
    expect(
      (await api.patch(`/api/issues/${issueId}`, { name: 'x' }, bearer(linusAuth.token))).status,
    ).toBe(404)
    expect((await api.delete(`/api/issues/${issueId}`, bearer(linusAuth.token))).status).toBe(404)
    expect(
      (await api.patch(`/api/projects/${projectId}`, { name: 'x' }, bearer(linusAuth.token)))
        .status,
    ).toBe(404)
    expect((await api.delete(`/api/projects/${projectId}`, bearer(linusAuth.token))).status).toBe(
      404,
    )
  })

  it('unauthenticated requests are rejected', async () => {
    const { projectId } = await setup('developer')

    expect((await api.get('/api/projects')).status).toBe(401)
    expect((await api.get(`/api/projects/${projectId}`)).status).toBe(401)
    expect((await api.get(`/api/projects/${projectId}/members`)).status).toBe(401)
    expect((await api.post('/api/projects', { name: 'x' })).status).toBe(401)
  })

  it('issues can only be assigned to project members', async () => {
    const { adaAuth, graceAuth, linusAuth, issueId } = await setup('senior_developer')

    // Linus is not a project member: assignment must be rejected.
    const assignOutsider = await api.patch(
      `/api/issues/${issueId}`,
      { assigneeId: linusAuth.userId },
      bearer(adaAuth.token),
    )
    expect(assignOutsider.status).toBe(400)
    expect(assignOutsider.json.error).toContain('project members')

    // Grace is a member: assignment succeeds.
    const assignMember = await api.patch(
      `/api/issues/${issueId}`,
      { assigneeId: graceAuth.userId },
      bearer(adaAuth.token),
    )
    expect(assignMember.status).toBe(200)
    expect(assignMember.json.assigneeId).toBe(graceAuth.userId)
  })

  it('issues cannot be moved into another project’s columns', async () => {
    const { adaAuth, graceAuth, issueId } = await setup('senior_developer')

    const otherProject = await createProject(graceAuth.token, { name: 'Other' })
    expect(otherProject.status).toBe(201)
    const otherColumns = await projectColumns(graceAuth.token, otherProject.json.id)

    const move = await api.patch(
      `/api/issues/${issueId}`,
      { columnId: otherColumns[0].id },
      bearer(adaAuth.token),
    )
    expect(move.status).toBe(400)
    expect(move.json.error).toContain('own project')
  })
})

describe('membership management edge cases', () => {
  it('candidate lookup returns 404 for an unknown email', async () => {
    const adaAuth = await registerAndLogin(ada)
    const project = await createProject(adaAuth.token, { name: 'Board' })

    const res = await api.get(
      `/api/projects/${project.json.id}/candidates?email=nobody%40example.com`,
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(404)
    expect(res.json.error).toBe('No user with that email')
  })

  it('changing the role of a non-member returns 404', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const project = await createProject(adaAuth.token, { name: 'Board' })

    const res = await api.patch(
      `/api/projects/${project.json.id}/members/${graceAuth.userId}`,
      { role: 'developer' },
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(404)
    expect(res.json.error).toBe('That user is not a member of this project')
  })

  it('removing a non-member returns 404', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const project = await createProject(adaAuth.token, { name: 'Board' })

    const res = await api.delete(
      `/api/projects/${project.json.id}/members/${graceAuth.userId}`,
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(404)
    expect(res.json.error).toBe('That user is not a member of this project')
  })

  it('removing a team that is not associated returns 404', async () => {
    const adaAuth = await registerAndLogin(ada)
    const project = await createProject(adaAuth.token, { name: 'Board' })
    const teamId = await createTeam(adaAuth.token, 'Unrelated')

    const res = await api.delete(
      `/api/projects/${project.json.id}/teams/${teamId}`,
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(404)
    expect(res.json.error).toBe('That team is not associated with this project')
  })

  it('the permissions endpoint includes create_issues for Senior Developers (revised matrix)', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const project = await createProject(adaAuth.token, { name: 'Board' })

    await api.post(
      `/api/projects/${project.json.id}/members`,
      { userId: graceAuth.userId, role: 'senior_developer' },
      bearer(adaAuth.token),
    )

    const res = await api.get(
      `/api/projects/${project.json.id}/permissions`,
      bearer(graceAuth.token),
    )
    expect(res.status).toBe(200)
    expect(res.json.role).toBe('senior_developer')
    expect(res.json.permissions).toContain('create_issues')
    expect(res.json.permissions).not.toContain('delete_project')
  })
})
