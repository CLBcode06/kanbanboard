import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'
import {
  users,
  projects,
  projectMembers,
  columns,
  types,
  issues,
  icons,
  sessions,
} from '../db/schema/index.ts'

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
    resetDb()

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

  describe('blockers', () => {
    type IssueWithLinks = { id: string; blockedByIds: string[]; blocksIds: string[] }

    // Creates an issue in the test column and returns its id.
    const createIssue = async (name: string, extra: Record<string, unknown> = {}) => {
      const res = await api.post('/api/issues', {
        name,
        description: '',
        context: '',
        columnId,
        typeId,
        ...extra,
      })
      expect(res.status).toBe(201)
      return res.json.id as string
    }

    // Reads an issue's links back through GET, so both directions are checked from the API.
    const getLinks = async (issueId: string) => {
      const res = await api.get(`/api/issues/${columnId}`)
      const issue = (res.json as IssueWithLinks[]).find((i) => i.id === issueId)
      return { blockedByIds: issue?.blockedByIds, blocksIds: issue?.blocksIds }
    }

    it('creates an issue with blockedByIds and links both directions', async () => {
      const a = await createIssue('A')
      const res = await api.post('/api/issues', {
        name: 'B',
        description: '',
        context: '',
        columnId,
        typeId,
        blockedByIds: [a],
      })

      expect(res.status).toBe(201)
      expect(res.json.blockedByIds).toEqual([a])
      expect(await getLinks(a)).toEqual({ blockedByIds: [], blocksIds: [res.json.id] })
    })

    it('creates an issue with blocksIds and links both directions', async () => {
      const b = await createIssue('B')
      const a = await createIssue('A', { blocksIds: [b] })

      expect(await getLinks(a)).toEqual({ blockedByIds: [], blocksIds: [b] })
      expect(await getLinks(b)).toEqual({ blockedByIds: [a], blocksIds: [] })
    })

    it('replaces the blocker list on PATCH', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B')
      const c = await createIssue('C', { blockedByIds: [a] })

      const res = await api.patch(`/api/issues/${c}`, { blockedByIds: [b] })

      expect(res.status).toBe(200)
      expect(res.json.blockedByIds).toEqual([b])
      expect(await getLinks(a)).toEqual({ blockedByIds: [], blocksIds: [] })
    })

    it('clears all blockers when PATCHed with an empty list', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B', { blockedByIds: [a] })

      const res = await api.patch(`/api/issues/${b}`, { blockedByIds: [] })

      expect(res.status).toBe(200)
      expect(await getLinks(b)).toEqual({ blockedByIds: [], blocksIds: [] })
    })

    it('accepts a PATCH that only changes links', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B')

      const res = await api.patch(`/api/issues/${b}`, { blocksIds: [a] })

      expect(res.status).toBe(200)
      expect(res.json.name).toBe('B')
      expect(res.json.blocksIds).toEqual([a])
    })

    it('leaves links alone when the fields are not sent', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B', { blockedByIds: [a] })

      const res = await api.patch(`/api/issues/${b}`, { name: 'B renamed' })

      expect(res.status).toBe(200)
      expect(res.json.blockedByIds).toEqual([a])
    })

    it('rejects an issue blocking itself', async () => {
      const a = await createIssue('A')

      const res = await api.patch(`/api/issues/${a}`, { blockedByIds: [a] })

      expect(res.status).toBe(400)
    })

    it('rejects an ID that does not exist and does not create the issue', async () => {
      const res = await api.post('/api/issues', {
        name: 'Orphan',
        description: '',
        context: '',
        columnId,
        typeId,
        blockedByIds: ['does-not-exist'],
      })

      expect(res.status).toBe(400)
      const list = await api.get(`/api/issues/${columnId}`)
      expect(list.json).toEqual([])
    })

    it('rejects an issue from another project', async () => {
      const { db } = await import('../db/index.ts')
      await db.insert(projects).values({ id: 'project2', name: 'Other', ownerId: '1' })
      await db
        .insert(columns)
        .values({ id: 'p2col', name: 'To Do', projectId: 'project2', position: 0 })
      await db.insert(issues).values({
        id: 'foreign',
        name: 'Foreign',
        description: '',
        context: '',
        columnId: 'p2col',
        typeId,
        createdAt: new Date().toISOString(),
      })
      const a = await createIssue('A')

      const res = await api.patch(`/api/issues/${a}`, { blockedByIds: ['foreign'] })

      expect(res.status).toBe(400)
    })

    it('rejects a direct loop (A blocks B, B blocks A)', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B', { blockedByIds: [a] })

      const res = await api.patch(`/api/issues/${b}`, { blocksIds: [a] })

      expect(res.status).toBe(400)
    })

    it('rejects a longer loop and keeps the existing links', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B', { blockedByIds: [a] })
      const c = await createIssue('C', { blockedByIds: [b] })

      // A → B → C already; C blocks A would close the loop.
      const res = await api.patch(`/api/issues/${a}`, { blockedByIds: [c] })

      expect(res.status).toBe(400)
      expect(await getLinks(a)).toEqual({ blockedByIds: [], blocksIds: [b] })
      expect(await getLinks(b)).toEqual({ blockedByIds: [a], blocksIds: [c] })
    })

    it('rejects link fields that are not arrays of IDs', async () => {
      const a = await createIssue('A')

      const notArray = await api.patch(`/api/issues/${a}`, { blockedByIds: 'abc' })
      const notStrings = await api.patch(`/api/issues/${a}`, { blocksIds: [1] })

      expect(notArray.status).toBe(400)
      expect(notStrings.status).toBe(400)
    })

    it('saves duplicate IDs only once', async () => {
      const a = await createIssue('A')

      const res = await api.post('/api/issues', {
        name: 'B',
        description: '',
        context: '',
        columnId,
        typeId,
        blockedByIds: [a, a],
      })

      expect(res.status).toBe(201)
      expect(res.json.blockedByIds).toEqual([a])
    })

    it('removes links when an issue is deleted', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B', { blockedByIds: [a] })

      await api.delete(`/api/issues/${a}`)

      expect(await getLinks(b)).toEqual({ blockedByIds: [], blocksIds: [] })
    })

    it('returns 404 when setting links on an issue that does not exist', async () => {
      const a = await createIssue('A')

      const res = await api.patch('/api/issues/does-not-exist', { blockedByIds: [a] })

      expect(res.status).toBe(404)
    })

    it('does not let a developer change blocker links', async () => {
      const a = await createIssue('A')
      const b = await createIssue('B')

      // A second user who is only a developer on the project.
      const { db } = await import('../db/index.ts')
      await db.insert(users).values({
        id: '2',
        firstName: 'Simon',
        lastName: 'Pegg',
        email: 'SP@example.com',
        password: 'password',
      })
      await db
        .insert(projectMembers)
        .values({ projectId: 'project1', userId: '2', role: 'developer' })
      await db.insert(sessions).values({
        token: 'dev-token',
        userId: '2',
        expiresAt: Date.now() + 60_000,
      })
      api.setAuthToken('dev-token')

      const res = await api.patch(`/api/issues/${b}`, { blockedByIds: [a] })

      expect(res.status).toBe(403)
      expect(await getLinks(b)).toEqual({ blockedByIds: [], blocksIds: [] })
    })
  })
})
