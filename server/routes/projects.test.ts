import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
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

beforeEach(async () => {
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

// Register a real user and log in through the real auth endpoint so the
// returned token is a genuine session fixture.
async function registerAndLogin(user: typeof ada) {
  const { json: registered } = await api.post('/api/users', user)

  const res = await api.post('/api/auth/login', {
    email: user.email,
    password: user.password,
  })

  return { userId: registered.id as string, token: res.json.token as string }
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` }
}

describe('/api/projects authentication', () => {
  it('returns 401 when the Authorization header is missing', async () => {
    const res = await api.get('/api/projects')
    expect(res.status).toBe(401)
    expect(res.json).toEqual({ error: 'Authentication required' })
  })

  it('returns 401 when the token is invalid', async () => {
    const res = await api.get('/api/projects', bearer('not-a-real-token'))
    expect(res.status).toBe(401)
    expect(res.json).toEqual({ error: 'Invalid or expired session' })
  })

  it('returns 401 for POST without a token', async () => {
    const res = await api.post('/api/projects', { name: 'Secret' })
    expect(res.status).toBe(401)
  })

  it('returns 401 for POST with an invalid token', async () => {
    const res = await api.post('/api/projects', { name: 'Secret' }, bearer('bogus'))
    expect(res.status).toBe(401)
  })

  it('returns 401 for DELETE without a token', async () => {
    const res = await api.delete('/api/projects/some-id')
    expect(res.status).toBe(401)
  })
})

describe('GET /api/projects (list)', () => {
  it('returns an empty list for a new user', async () => {
    const { token } = await registerAndLogin(ada)

    const res = await api.get('/api/projects', bearer(token))
    expect(res.status).toBe(200)
    expect(res.json).toEqual([])
  })

  // it('returns only the authenticated user’s projects', async () => {
  //   const adaAuth = await registerAndLogin(ada)
  //   const graceAuth = await registerAndLogin(grace)

  //   await api.post('/api/projects', { name: 'Ada One' }, bearer(adaAuth.token))
  //   await api.post('/api/projects', { name: 'Ada Two' }, bearer(adaAuth.token))
  //   await api.post('/api/projects', { name: 'Grace One' }, bearer(graceAuth.token))

  //   const res = await api.get('/api/projects', bearer(adaAuth.token))
  //   expect(res.status).toBe(200)
  //   expect(res.json).toHaveLength(2)
  //   expect(res.json.map((p: { name: string }) => p.name).sort()).toEqual(['Ada One', 'Ada Two'])
  //   expect(res.json.every((p: { ownerId: string }) => p.ownerId === adaAuth.userId)).toBe(true)
  // })
})

describe('POST /api/projects (create)', () => {
  it('creates a project owned by the authenticated user', async () => {
    const { userId, token } = await registerAndLogin(ada)

    const res = await api.post('/api/projects', { name: 'New Project' }, bearer(token))
    expect(res.status).toBe(201)
    expect(res.json.name).toBe('New Project')
    expect(res.json.ownerId).toBe(userId)
  })

  it('can create multiple projects, each with its own default issue types', async () => {
    const { token } = await registerAndLogin(ada)

    const first = await api.post('/api/projects', { name: 'First' }, bearer(token))
    const second = await api.post('/api/projects', { name: 'Second' }, bearer(token))

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)

    // Default types have primary-key ids, so every project must get its own.
    const { db } = await import('../db/index.ts')
    const allTypes = await db.query.types.findMany()
    expect(allTypes).toHaveLength(4)
    expect(new Set(allTypes.map((t: { id: string }) => t.id)).size).toBe(4)
  })

  it('ignores a client-provided ownerId', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)

    const res = await api.post(
      '/api/projects',
      { name: 'Forgery', ownerId: graceAuth.userId },
      bearer(adaAuth.token),
    )

    expect(res.status).toBe(201)
    expect(res.json.ownerId).toBe(adaAuth.userId)
    expect(res.json.ownerId).not.toBe(graceAuth.userId)
  })

  it('trims the project name', async () => {
    const { token } = await registerAndLogin(ada)

    const res = await api.post('/api/projects', { name: '  Padded  ' }, bearer(token))
    expect(res.status).toBe(201)
    expect(res.json.name).toBe('Padded')
  })

  it.each([
    ['name is missing', {}],
    ['name is empty', { name: '' }],
    ['name is whitespace', { name: '   ' }],
    ['name is not a string', { name: 42 }],
  ])('returns 400 when %s', async (_label, body) => {
    const { token } = await registerAndLogin(ada)

    const res = await api.post('/api/projects', body, bearer(token))
    expect(res.status).toBe(400)
    expect(res.json).toEqual({ error: 'Project name is required' })
  })

  it('creates the four default Kanban columns', async () => {
    const { token } = await registerAndLogin(ada)
    const { json: project } = await api.post('/api/projects', { name: 'Board' }, bearer(token))

    const res = await api.get(`/api/columns/${project.id}`)
    expect(res.status).toBe(200)
    expect(res.json.map((c: { name: string; position: number }) => [c.name, c.position])).toEqual([
      ['To Do', 0],
      ['In Progress', 1],
      ['In Review', 2],
      ['Done', 3],
    ])
  })

  it('creates the default anchor links', async () => {
    const { token } = await registerAndLogin(ada)
    const { json: project } = await api.post('/api/projects', { name: 'Links' }, bearer(token))

    const res = await api.get(`/api/anchor-links/${project.id}`)
    expect(res.status).toBe(200)
    expect(res.json.map((l: { title: string }) => l.title)).toEqual([
      'Presentation',
      'Demo',
      'Report',
      'Documentation',
    ])
  })
})

describe('GET /api/projects/:projectId (detail)', () => {
  it('returns the project with its board data for the owner', async () => {
    const { token } = await registerAndLogin(ada)
    const { json: project } = await api.post('/api/projects', { name: 'Board' }, bearer(token))

    const res = await api.get(`/api/projects/${project.id}`, bearer(token))
    expect(res.status).toBe(200)
    expect(res.json.name).toBe('Board')
    expect(res.json.columns).toHaveLength(4)
    expect(res.json.anchorLinks).toHaveLength(4)
  })

  it('returns 404 when another user requests the project', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const { json: project } = await api.post(
      '/api/projects',
      { name: 'Private' },
      bearer(adaAuth.token),
    )

    const res = await api.get(`/api/projects/${project.id}`, bearer(graceAuth.token))
    expect(res.status).toBe(404)
    expect(res.json).toEqual({ error: 'Project not found' })
  })

  it('returns 404 when the project does not exist', async () => {
    const { token } = await registerAndLogin(ada)

    const res = await api.get('/api/projects/nonexistent', bearer(token))
    expect(res.status).toBe(404)
    expect(res.json).toEqual({ error: 'Project not found' })
  })
})

describe('PATCH /api/projects/:projectId (rename)', () => {
  it('renames the project for the owner', async () => {
    const { token } = await registerAndLogin(ada)
    const { json: project } = await api.post('/api/projects', { name: 'Old' }, bearer(token))

    const res = await api.patch(
      `/api/projects/${project.id}`,
      { name: '  New Name  ' },
      bearer(token),
    )
    expect(res.status).toBe(200)
    expect(res.json.name).toBe('New Name')

    const detail = await api.get(`/api/projects/${project.id}`, bearer(token))
    expect(detail.json.name).toBe('New Name')
  })

  it('returns 404 when another user tries to rename', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const { json: project } = await api.post(
      '/api/projects',
      { name: 'Mine' },
      bearer(adaAuth.token),
    )

    const res = await api.patch(
      `/api/projects/${project.id}`,
      { name: 'Hijacked' },
      bearer(graceAuth.token),
    )
    expect(res.status).toBe(404)
  })

  it('returns 400 for an invalid name', async () => {
    const { token } = await registerAndLogin(ada)
    const { json: project } = await api.post('/api/projects', { name: 'Valid' }, bearer(token))

    const res = await api.patch(`/api/projects/${project.id}`, { name: '  ' }, bearer(token))
    expect(res.status).toBe(400)
    expect(res.json).toEqual({ error: 'Project name is required' })
  })
})

describe('DELETE /api/projects/:projectId', () => {
  it('deletes the project for the owner and cascades its board', async () => {
    const { token } = await registerAndLogin(ada)
    const { json: project } = await api.post('/api/projects', { name: 'Doomed' }, bearer(token))

    const res = await api.delete(`/api/projects/${project.id}`, bearer(token))
    expect(res.status).toBe(204)

    const detail = await api.get(`/api/projects/${project.id}`, bearer(token))
    expect(detail.status).toBe(404)

    const columnsRes = await api.get(`/api/columns/${project.id}`)
    expect(columnsRes.json).toEqual([])
  })

  it('returns 403 when another user tries to delete', async () => {
    const adaAuth = await registerAndLogin(ada)
    const graceAuth = await registerAndLogin(grace)
    const { json: project } = await api.post(
      '/api/projects',
      { name: 'Mine' },
      bearer(adaAuth.token),
    )

    const res = await api.delete(`/api/projects/${project.id}`, bearer(graceAuth.token))
    expect(res.status).toBe(403)
    expect(res.json).toEqual({ error: 'You do not own this project' })

    // The project still exists for its owner.
    const detail = await api.get(`/api/projects/${project.id}`, bearer(adaAuth.token))
    expect(detail.status).toBe(200)
  })

  it('returns 404 when the project does not exist', async () => {
    const { token } = await registerAndLogin(ada)

    const res = await api.delete('/api/projects/nonexistent', bearer(token))
    expect(res.status).toBe(404)
  })
})
