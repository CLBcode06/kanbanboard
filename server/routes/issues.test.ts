import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'
import { users, projects, columns, types, issues, icons, sessions } from '../db/schema/index.ts'

vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

describe('/api/issues', () => {
  let api: Awaited<ReturnType<typeof startTestServer>>
  let columnId: string
  let otherColumnId: string
  let typeId: string
  let iconId: string

  beforeAll(async () => {
    api = await startTestServer()
  })

  afterAll(async () => {
    await api.close()
  })

  beforeEach(async () => {
    await resetDb()

    // Create a user, project, columns, and issue type to satisfy foreign keys
    const { db } = await import('../db/index.ts')
    await db.delete(icons) // Clear icons table to avoid foreign key issues

    await db.insert(users).values({
      id: '1',
      firstName: 'Edgar',
      lastName: 'Wright',
      email: 'EW@example.com',
      password: 'password',
    })
    await db.insert(projects).values({ id: 'project1', name: 'Board', ownerId: '1' })

    columnId = 'col1'
    otherColumnId = 'col2'
    await db.insert(columns).values([
      { id: columnId, name: 'To Do', projectId: 'project1', position: 0 },
      { id: otherColumnId, name: 'Done', projectId: 'project1', position: 1 },
    ])

    iconId = 'feature-icon'
    await db
      .insert(icons)
      .values({ id: iconId, title: 'Feature', altText: 'Feature Icon', imageLoc: 'abc' })

    typeId = 'type1'
    await db
      .insert(types)
      .values({ id: typeId, title: 'Feature', projectId: 'project1', colourHex: 0 })

    // Issues are session-protected, so give the test client a valid session.
    await db.insert(sessions).values({
      token: 'test-token',
      userId: '1',
      expiresAt: Date.now() + 60_000,
    })
    api.setAuthToken('test-token')
  })

  it('returns issues for a column sorted by position', async () => {
    const { db } = await import('../db/index.ts')
    await db.insert(issues).values([
      {
        id: 'last',
        name: 'Third Issue',
        description: 'Desc',
        context: 'Ctx',
        columnId,
        typeId,
        position: 2,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'first',
        name: 'First Issue',
        description: 'Desc',
        context: 'Ctx',
        columnId,
        typeId,
        position: 0,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'middle',
        name: 'Second Issue',
        description: 'Desc',
        context: 'Ctx',
        columnId,
        typeId,
        position: 1,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'other',
        name: 'Other Column Issue',
        description: 'Desc',
        context: 'Ctx',
        columnId: otherColumnId,
        typeId,
        position: 0,
        createdAt: new Date().toISOString(),
      },
    ])

    const res = await api.get(`/api/issues/${columnId}`)
    expect(res.status).toBe(200)
    expect(res.json.map((i: { name: string }) => i.name)).toEqual([
      'First Issue',
      'Second Issue',
      'Third Issue',
    ])
  })

  it('creates a new issue, trims fields, and sets default position at the end', async () => {
    await api.post('/api/issues', {
      name: 'First Task',
      description: 'Initial setup',
      context: 'Backend',
      columnId,
      typeId,
    })

    const res = await api.post('/api/issues', {
      name: '  Second Task  ',
      description: '  Trimmed description  ',
      context: '  Frontend  ',
      columnId,
      typeId,
      importanceWeight: 'medium',
      dueDate: '2026-12-01',
      tool: 'ChatGPT',
    })

    expect(res.status).toBe(201)
    expect(res.json.name).toBe('Second Task')
    expect(res.json.description).toBe('Trimmed description')
    expect(res.json.context).toBe('Frontend')
    expect(res.json.position).toBe(1)
    expect(res.json.importanceWeight).toBe('medium')
    expect(res.json.dueDate).toBe(new Date('2026-12-01').toISOString())
    expect(res.json.tool).toBe('ChatGPT')
  })

  it('returns 400 when required fields are missing or blank', async () => {
    const blankName = await api.post('/api/issues', {
      name: '   ',
      description: 'Desc',
      context: 'Ctx',
      columnId,
      typeId,
    })
    expect(blankName.status).toBe(400)

    const missingFields = await api.post('/api/issues', {
      name: 'Valid Name',
      columnId,
    })
    expect(missingFields.status).toBe(400)
  })

  it('updates an issue and moves it between columns', async () => {
    const created = await api.post('/api/issues', {
      name: 'Old Title',
      description: 'Old Desc',
      context: 'Old Ctx',
      columnId,
      typeId,
    })
    const issueId = created.json.id

    const res = await api.patch(`/api/issues/${issueId}`, {
      name: '  New Title  ',
      columnId: otherColumnId,
      position: 0.5,
      dueDate: null,
    })

    expect(res.status).toBe(200)
    expect(res.json.name).toBe('New Title')
    expect(res.json.description).toBe('Old Desc')
    expect(res.json.columnId).toBe(otherColumnId)
    expect(res.json.position).toBe(0.5)
    expect(res.json.dueDate).toBeNull()
  })

  it('returns 404 when updating a non-existent issue', async () => {
    const res = await api.patch('/api/issues/does-not-exist', { name: 'Test' })
    expect(res.status).toBe(404)
  })

  it('deletes an issue and returns 204', async () => {
    const created = await api.post('/api/issues', {
      name: 'Temp Issue',
      description: 'Desc',
      context: 'Ctx',
      columnId,
      typeId,
    })

    const delRes = await api.delete(`/api/issues/${created.json.id}`)
    expect(delRes.status).toBe(204)

    const listRes = await api.get(`/api/issues/${columnId}`)
    expect(listRes.json).toEqual([])
  })
})
