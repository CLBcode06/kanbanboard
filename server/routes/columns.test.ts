import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'
import { users, projects, columns, sessions } from '../db/schema/index.ts'

vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

describe('/api/columns', () => {
  let api: Awaited<ReturnType<typeof startTestServer>>
  let projectId: string

  beforeAll(async () => {
    api = await startTestServer()
  })

  afterAll(async () => {
    await api.close()
  })

  beforeEach(async () => {
    await resetDb()

    // Create a user and a project for testing, to allow for column creation
    const { db } = await import('../db/index.ts')
    await db.insert(users).values({
      id: '1',
      firstName: 'Edgar',
      lastName: 'Wright',
      email: 'EW@example.com',
      password: 'password',
    })
    projectId = 'project1'
    await db.insert(projects).values({ id: projectId, name: 'Board', ownerId: '1' })

    // Columns are session-protected, so give the test client a valid session.
    await db.insert(sessions).values({
      token: 'test-token',
      userId: '1',
      expiresAt: Date.now() + 60_000,
    })
    api.setAuthToken('test-token')
  })

  it('returns columns sorted by position', async () => {
    const { db } = await import('../db/index.ts')
    await db.insert(columns).values([
      { id: 'last', name: 'Done', projectId, position: 2 },
      { id: 'first', name: 'To Do', projectId, position: 0 },
      { id: 'middle', name: 'In Progress', projectId, position: 1 },
      // Positions out of order to test sorting
    ])

    const res = await api.get(`/api/columns/${projectId}`)
    expect(res.status).toBe(200)
    expect(res.json.map((c: { name: string }) => c.name)).toEqual(['To Do', 'In Progress', 'Done'])
  })

  it('creates a new column, with default position at the end', async () => {
    await api.post('/api/columns', { name: 'Backlog', projectId })
    const res = await api.post('/api/columns', { name: '  Review  ', projectId })
    // tests that whitespace is trimmed and position is set to 1 (after Backlog at position 0)
    expect(res.status).toBe(201)
    expect(res.json.name).toBe('Review')
    expect(res.json.position).toBe(1)
  })

  it('returns 400 when name or projectId is missing', async () => {
    const blankName = await api.post('/api/columns', { name: '   ', projectId })
    expect(blankName.status).toBe(400)

    const noProject = await api.post('/api/columns', { name: 'Valid Name' })
    expect(noProject.status).toBe(400)
  })

  it('updates a column name and position', async () => {
    const created = await api.post('/api/columns', { name: 'Old Name', projectId })
    const colId = created.json.id

    const res = await api.patch(`/api/columns/${colId}`, { name: 'New Name', position: 5 })
    expect(res.status).toBe(200)
    expect(res.json.name).toBe('New Name')
    expect(res.json.position).toBe(5)
  })

  it('returns 404 when updating a non-existent column', async () => {
    const res = await api.patch('/api/columns/does-not-exist', { name: 'Test' })
    expect(res.status).toBe(404)
  })

  it('deletes a column and returns 204', async () => {
    const created = await api.post('/api/columns', { name: 'Temp', projectId })
    const delRes = await api.delete(`/api/columns/${created.json.id}`)
    expect(delRes.status).toBe(204)

    const listRes = await api.get(`/api/columns/${projectId}`)
    expect(listRes.json).toEqual([])
  })
})
