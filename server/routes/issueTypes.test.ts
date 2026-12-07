import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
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

async function registerAndLogin(user: typeof ada) {
  const { json: registered } = await api.post('/api/users', user)
  const res = await api.post('/api/auth/login', {
    email: user.email,
    password: user.password,
  })
  return { userId: registered.id as string, token: res.json.token as string }
}

async function createProject(token: string, name: string) {
  const res = await api.post('/api/projects', { name }, bearer(token))
  return res.json.id as string
}

async function projectColumns(token: string, projectId: string) {
  const res = await api.get(`/api/columns/${projectId}`, bearer(token))
  return res.json as { id: string; name: string }[]
}

async function projectTypes(token: string, projectId: string) {
  const res = await api.get(`/api/types/${projectId}`, bearer(token))
  return res
}

function issueBody(columnId: string, typeId: string) {
  return { name: 'New card', description: 'desc', context: '', columnId, typeId }
}

describe('GET /api/types/:projectId', () => {
  it('rejects unauthenticated requests', async () => {
    const { token } = await registerAndLogin(ada)
    const projectId = await createProject(token, 'Board')

    const res = await api.get(`/api/types/${projectId}`)
    expect(res.status).toBe(401)
  })

  it('rejects non-members with 404', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const projectId = await createProject(adaAuth.token, 'Board')

    const res = await api.get(`/api/types/${projectId}`, bearer(graceAuth.token))
    expect(res.status).toBe(404)
  })

  it('returns the project’s real default issue types to the owner', async () => {
    const { token } = await registerAndLogin(ada)
    const projectId = await createProject(token, 'Board')

    const res = await api.get(`/api/types/${projectId}`, bearer(token))
    expect(res.status).toBe(200)
    expect(res.json).toHaveLength(2)
    expect(res.json.map((t: { title: string }) => t.title).sort()).toEqual(['Bug', 'Feature'])
    expect(
      res.json.every((t: { id: string; projectId: string }) => t.projectId === projectId),
    ).toBe(true)

    // The returned ids correspond to real database records.
    const { db } = await import('../db/index.ts')
    const { types } = await import('../db/schema/index.ts')
    for (const row of res.json as { id: string }[]) {
      const stored = db.select({ id: types.id }).from(types).where(eq(types.id, row.id)).get()
      expect(stored).toBeDefined()
    }
  })

  it('lets all four project roles retrieve the types', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)
    const projectId = await createProject(adaAuth.token, 'Board')

    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'project_manager' },
      bearer(adaAuth.token),
    )
    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: linusAuth.userId, role: 'senior_developer' },
      bearer(adaAuth.token),
    )

    // Admin, Project Manager and Senior Developer can all retrieve the types.
    expect((await projectTypes(adaAuth.token, projectId)).status).toBe(200)
    expect((await projectTypes(graceAuth.token, projectId)).status).toBe(200)
    expect((await projectTypes(linusAuth.token, projectId)).status).toBe(200)

    // Demote Linus to Developer and re-check.
    const demote = await api.patch(
      `/api/projects/${projectId}/members/${linusAuth.userId}`,
      { role: 'developer' },
      bearer(adaAuth.token),
    )
    expect(demote.status).toBe(200)
    expect((await projectTypes(linusAuth.token, projectId)).status).toBe(200)
  })

  it('never returns types belonging to other projects', async () => {
    const adaAuth = await registerAndLogin(ada)
    const projectA = await createProject(adaAuth.token, 'A')
    const projectB = await createProject(adaAuth.token, 'B')

    const { db } = await import('../db/index.ts')
    const { types } = await import('../db/schema/index.ts')
    const bIds = db
      .select({ id: types.id })
      .from(types)
      .where(eq(types.projectId, projectB))
      .all()
      .map((t) => t.id)

    const res = await projectTypes(adaAuth.token, projectA)
    expect(res.status).toBe(200)
    const aIds = (res.json as { id: string }[]).map((t) => t.id)
    expect(aIds.length).toBeGreaterThan(0)
    for (const id of aIds) {
      expect(bIds).not.toContain(id)
    }
  })
})

describe('project → types → issue integration (real API chain)', () => {
  it('creates an issue on a personal project using a real fetched type', async () => {
    const { token } = await registerAndLogin(ada)
    const projectId = await createProject(token, 'Personal')

    const types = await projectTypes(token, projectId)
    expect(types.status).toBe(200)
    const realTypeId = (types.json as { id: string }[])[0].id

    const columns = await projectColumns(token, projectId)
    const res = await api.post('/api/issues', issueBody(columns[0].id, realTypeId), bearer(token))

    expect(res.status).toBe(201)
    expect(res.json.typeId).toBe(realTypeId)
    expect(res.json.columnId).toBe(columns[0].id)

    // The issue is really persisted with the correct project's type.
    const { db } = await import('../db/index.ts')
    const { issues } = await import('../db/schema/index.ts')
    const stored = db.select().from(issues).where(eq(issues.id, res.json.id)).get()
    expect(stored?.typeId).toBe(realTypeId)

    const listed = await api.get(`/api/issues/${columns[0].id}`, bearer(token))
    expect(listed.json.map((i: { id: string }) => i.id)).toContain(res.json.id)
  })

  it('creates an issue on a team-based project using a real fetched type', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const teamId = (
      await api.post('/api/teams', { title: 'Core', description: 'Core' }, bearer(adaAuth.token))
    ).json.id as string
    await api.post(
      `/api/teams/${teamId}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )

    const projectRes = await api.post(
      '/api/projects',
      { name: 'Team board', teamId },
      bearer(adaAuth.token),
    )
    const projectId = projectRes.json.id as string

    // A team member (Developer) can retrieve the types...
    const types = await projectTypes(graceAuth.token, projectId)
    expect(types.status).toBe(200)

    // ...but only the Admin can create issues, using the real type id.
    const realTypeId = (types.json as { id: string }[])[1].id
    const columns = await projectColumns(adaAuth.token, projectId)
    const res = await api.post(
      '/api/issues',
      issueBody(columns[0].id, realTypeId),
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(201)
    expect(res.json.typeId).toBe(realTypeId)
  })
})

describe('issue type validation', () => {
  // Sets up owner + project + columns + types, returns what the tests need.
  async function setup() {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const projectId = await createProject(adaAuth.token, 'Board')
    const otherProjectId = await createProject(graceAuth.token, 'Other')
    const columns = await projectColumns(adaAuth.token, projectId)
    const types = (await projectTypes(adaAuth.token, projectId)).json as { id: string }[]
    const otherTypes = (await projectTypes(graceAuth.token, otherProjectId)).json as {
      id: string
    }[]

    const created = await api.post(
      '/api/issues',
      issueBody(columns[0].id, types[0].id),
      bearer(adaAuth.token),
    )
    return {
      adaAuth,
      graceAuth,
      projectId,
      columns,
      types,
      otherTypes,
      otherColumns: await projectColumns(graceAuth.token, otherProjectId),
      issueId: created.json.id as string,
    }
  }

  it('rejects a missing issue type', async () => {
    const { adaAuth, columns } = await setup()

    const res = await api.post(
      '/api/issues',
      { name: 'No type', description: 'd', context: '', columnId: columns[0].id },
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(400)
  })

  it.each(['feature', 'bug', 'default-issue-type'])(
    'rejects the placeholder type id %s',
    async (placeholder) => {
      const { adaAuth, columns } = await setup()

      const res = await api.post(
        '/api/issues',
        issueBody(columns[0].id, placeholder),
        bearer(adaAuth.token),
      )
      expect(res.status).toBe(400)
      expect(res.json.error).toContain('type')
    },
  )

  it('rejects a type belonging to another project', async () => {
    const { adaAuth, columns, otherTypes } = await setup()

    const res = await api.post(
      '/api/issues',
      issueBody(columns[0].id, otherTypes[0].id),
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(400)
    expect(res.json.error).toContain('project')
  })

  it('accepts a valid same-project type', async () => {
    const { adaAuth, columns, types } = await setup()

    const res = await api.post(
      '/api/issues',
      issueBody(columns[1].id, types[1].id),
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(201)
  })

  it('rejects changing an issue type to another project’s type', async () => {
    const { adaAuth, issueId, otherTypes } = await setup()

    const res = await api.patch(
      `/api/issues/${issueId}`,
      { typeId: otherTypes[1].id },
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(400)
  })

  it('allows changing an issue type within the same project', async () => {
    const { adaAuth, issueId, types } = await setup()

    const res = await api.patch(
      `/api/issues/${issueId}`,
      { typeId: types[1].id },
      bearer(adaAuth.token),
    )
    expect(res.status).toBe(200)
    expect(res.json.typeId).toBe(types[1].id)
  })

  it('a Developer cannot change an issue’s type', async () => {
    const { adaAuth, graceAuth, projectId, issueId, types } = await setup()
    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )

    const res = await api.patch(
      `/api/issues/${issueId}`,
      { typeId: types[1].id },
      bearer(graceAuth.token),
    )
    expect(res.status).toBe(403)
  })
})

describe('role permissions for issue creation', () => {
  async function setupWithRole(role: string) {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const projectId = await createProject(adaAuth.token, 'Board')
    await api.post(
      `/api/projects/${projectId}/members`,
      { userId: graceAuth.userId, role },
      bearer(adaAuth.token),
    )
    const columns = await projectColumns(adaAuth.token, projectId)
    const types = (await projectTypes(adaAuth.token, projectId)).json as { id: string }[]
    return { adaAuth, graceAuth, columns, types }
  }

  it('Admin and Project Manager can create issues', async () => {
    const { adaAuth, graceAuth, columns, types } = await setupWithRole('project_manager')

    const adminRes = await api.post(
      '/api/issues',
      issueBody(columns[0].id, types[0].id),
      bearer(adaAuth.token),
    )
    expect(adminRes.status).toBe(201)

    const pmRes = await api.post(
      '/api/issues',
      issueBody(columns[1].id, types[1].id),
      bearer(graceAuth.token),
    )
    expect(pmRes.status).toBe(201)
  })

  it('Senior Developers can create issues; Developers cannot', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const linusAuth = await registerAndLogin(linus)

    // Senior Developer project: Grace may create issues (revised requirement).
    const seniorProject = await createProject(adaAuth.token, 'Senior board')
    await api.post(
      `/api/projects/${seniorProject}/members`,
      { userId: graceAuth.userId, role: 'senior_developer' },
      bearer(adaAuth.token),
    )
    const seniorColumns = await projectColumns(adaAuth.token, seniorProject)
    const seniorTypes = (await projectTypes(adaAuth.token, seniorProject)).json as { id: string }[]
    const seniorRes = await api.post(
      '/api/issues',
      issueBody(seniorColumns[0].id, seniorTypes[0].id),
      bearer(graceAuth.token),
    )
    expect(seniorRes.status).toBe(201)

    // Developer project: Linus may not create issues.
    const devProject = await createProject(adaAuth.token, 'Dev board')
    await api.post(
      `/api/projects/${devProject}/members`,
      { userId: linusAuth.userId, role: 'developer' },
      bearer(adaAuth.token),
    )
    const devColumns = await projectColumns(adaAuth.token, devProject)
    const devTypes = (await projectTypes(adaAuth.token, devProject)).json as { id: string }[]
    const devRes = await api.post(
      '/api/issues',
      issueBody(devColumns[0].id, devTypes[0].id),
      bearer(linusAuth.token),
    )
    expect(devRes.status).toBe(403)
  })
})

describe('issue creation edge cases', () => {
  it('creating an issue in a non-existent column returns 404', async () => {
    const { token } = await registerAndLogin(ada)
    await createProject(token, 'Board')

    const res = await api.post(
      '/api/issues',
      issueBody('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000'),
      bearer(token),
    )
    expect(res.status).toBe(404)
    expect(res.json.error).toBe('Column not found')
  })

  it('deleting a non-existent issue returns 404', async () => {
    const { token } = await registerAndLogin(ada)
    await createProject(token, 'Board')

    const res = await api.delete('/api/issues/00000000-0000-0000-0000-000000000000', bearer(token))
    expect(res.status).toBe(404)
    expect(res.json.error).toBe('Issue not found')
  })
})
