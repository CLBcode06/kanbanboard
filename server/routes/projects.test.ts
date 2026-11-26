import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'

vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

// Register a user and sign them in, returning the user id and session cookie.
async function registerAndLogin(
  api: Awaited<ReturnType<typeof startTestServer>>,
  firstName: string,
  lastName: string,
  email: string,
) {
  const { json: user } = await api.post('/api/users', {
    firstName,
    lastName,
    email,
    password: 'password',
  })
  const login = await api.post('/api/auth/login', { email, password: 'password' })
  expect(login.status).toBe(200)
  const cookie = login.cookies[0].split(';')[0] // "session=<token>"
  return { id: user.id as string, cookie }
}

describe('/api/projects', () => {
  let api: Awaited<ReturnType<typeof startTestServer>>
  let owner: { id: string; cookie: string }
  let other: { id: string; cookie: string }

  beforeAll(async () => {
    api = await startTestServer()
  })

  afterAll(async () => {
    await api.close()
  })

  beforeEach(async () => {
    await resetDb()

    owner = await registerAndLogin(api, 'Edgar', 'Wright', 'ew@example.com')
    other = await registerAndLogin(api, 'Simon', 'Pegg', 'sp@example.com')
  })

  it('requires an authenticated session for every project route', async () => {
    const list = await api.get('/api/projects')
    expect(list.status).toBe(401)

    const create = await api.post('/api/projects', { name: 'New Project' })
    expect(create.status).toBe(401)

    const get = await api.get('/api/projects/any-id')
    expect(get.status).toBe(401)

    const remove = await api.delete('/api/projects/any-id')
    expect(remove.status).toBe(401)
  })

  it('rejects an invalid or expired session cookie', async () => {
    const res = await api.get('/api/projects', 'session=not-a-valid-token')
    expect(res.status).toBe(401)
    expect(res.json).toEqual({ error: 'Invalid or expired session' })
  })

  it('creates a new project under the authenticated user and returns it', async () => {
    const res = await api.post('/api/projects', { name: 'New Project' }, owner.cookie)
    expect(res.status).toBe(201)
    expect(res.json.name).toBe('New Project')
    expect(res.json.ownerId).toBe(owner.id)
  })

  it('derives ownership from the session, ignoring any ownerId in the body', async () => {
    const res = await api.post(
      '/api/projects',
      { name: 'Spoofed Project', ownerId: other.id },
      owner.cookie,
    )
    expect(res.status).toBe(201)
    expect(res.json.ownerId).toBe(owner.id)
  })

  it('creates the four default Kanban columns in order when a project is created', async () => {
    const created = await api.post('/api/projects', { name: 'Board Project' }, owner.cookie)
    expect(created.status).toBe(201)

    const res = await api.get(`/api/projects/${created.json.id}`, owner.cookie)
    expect(res.status).toBe(200)
    expect(res.json.columns.map((c: { name: string }) => c.name)).toEqual([
      'To Do',
      'In Progress',
      'In Review',
      'Done',
    ])
  })

  it('lists only the authenticated user\'s projects', async () => {
    await api.post('/api/projects', { name: 'Mine' }, owner.cookie)
    await api.post('/api/projects', { name: 'Theirs' }, other.cookie)

    const mine = await api.get('/api/projects', owner.cookie)
    expect(mine.status).toBe(200)
    expect(mine.json).toHaveLength(1)
    expect(mine.json[0].name).toBe('Mine')

    const theirs = await api.get('/api/projects', other.cookie)
    expect(theirs.json).toHaveLength(1)
    expect(theirs.json[0].name).toBe('Theirs')
  })

  it('returns 400 when the project name is missing', async () => {
    const noName = await api.post('/api/projects', {}, owner.cookie)
    expect(noName.status).toBe(400)

    const blankName = await api.post('/api/projects', { name: '   ' }, owner.cookie)
    expect(blankName.status).toBe(400)
  })

  it('returns 204 when the owner deletes their project', async () => {
    const created = await api.post('/api/projects', { name: 'Project to Delete' }, owner.cookie)
    const deleteRes = await api.delete(`/api/projects/${created.json.id}`, owner.cookie)
    expect(deleteRes.status).toBe(204)
  })

  it('does not let another user read or delete a project they do not own', async () => {
    const created = await api.post('/api/projects', { name: 'Private Project' }, owner.cookie)
    const projectId = created.json.id

    // Reading someone else's project returns 404 without revealing it exists.
    const read = await api.get(`/api/projects/${projectId}`, other.cookie)
    expect(read.status).toBe(404)

    // Deleting someone else's project returns 404 and leaves it in place.
    const remove = await api.delete(`/api/projects/${projectId}`, other.cookie)
    expect(remove.status).toBe(404)
    const stillThere = await api.get(`/api/projects/${projectId}`, owner.cookie)
    expect(stillThere.status).toBe(200)
    expect(stillThere.json.name).toBe('Private Project')
  })

  it('returns 404 when trying to get a non-existent project', async () => {
    const res = await api.get('/api/projects/nonexistent', owner.cookie)
    expect(res.status).toBe(404)
  })
})
