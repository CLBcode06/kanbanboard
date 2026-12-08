import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startAuthedTestServer } from '../test/authedTestApp.ts'
import { users } from '../db/schema/index.ts'
import type { AnchorLink } from '../db/schema/index.ts'

vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

describe('/api/anchor-links', () => {
  let api: Awaited<ReturnType<typeof startAuthedTestServer>>
  let projectId: string
  let token: string
  let links: AnchorLink[]

  beforeAll(async () => {
    api = await startAuthedTestServer()
  })

  afterAll(async () => {
    await api.close()
  })

  beforeEach(async () => {
    resetDb()

    const { db } = await import('../db/index.ts')
    await db.insert(users).values({
      id: '1',
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: 'test-password',
    })

    // Creating a project through the API also creates its default links.
    // Projects are session-protected (Issue #9), so log in first and let the
    // server derive the owner from the session.
    const login = await api.post('/api/auth/login', {
      email: 'test@example.com',
      password: 'test-password',
    })
    token = login.json.token as string
    api.setAuthToken(token)

    const project = await api.post(
      '/api/projects',
      { name: 'Board' },
      { Authorization: `Bearer ${token}` },
    )
    projectId = project.json.id
    links = (await api.get(`/api/anchor-links/${projectId}`)).json
  })

  describe('GET /:projectId', () => {
    it('returns the four default links of a new project, in order', () => {
      expect(links.map((l) => l.title)).toEqual(['Presentation', 'Demo', 'Report', 'Documentation'])
      expect(links.map((l) => l.position)).toEqual([0, 1, 2, 3])
      expect(links.every((l) => l.link === '' && l.projectId === projectId)).toBe(true)
    })

    it('returns an empty list for an unknown project', async () => {
      const res = await api.get('/api/anchor-links/nonexistent')

      expect(res.status).toBe(404)
      expect(res.json).toEqual({ error: 'Project not found' })
    })

    it('returns an empty list after the project is deleted', async () => {
      await api.delete(`/api/projects/${projectId}`, { Authorization: `Bearer ${token}` })

      const res = await api.get(`/api/anchor-links/${projectId}`)

      expect(res.status).toBe(404)
      expect(res.json).toEqual({ error: 'Project not found' })
    })
  })

  describe('PATCH /:anchorLinkId', () => {
    it('saves a url and keeps the title', async () => {
      const res = await api.patch(`/api/anchor-links/${links[0].id}`, {
        link: 'https://example.com/slides',
      })

      expect(res.status).toBe(200)
      expect(res.json).toMatchObject({
        title: 'Presentation',
        link: 'https://example.com/slides',
      })

      const after = await api.get(`/api/anchor-links/${projectId}`)
      expect(after.json[0].link).toBe('https://example.com/slides')
      expect(after.json[1].link).toBe('')
    })

    it('updates the title', async () => {
      const res = await api.patch(`/api/anchor-links/${links[0].id}`, { title: 'Slides' })

      expect(res.status).toBe(200)
      expect(res.json.title).toBe('Slides')
    })

    it('trims whitespace', async () => {
      const res = await api.patch(`/api/anchor-links/${links[0].id}`, {
        link: '  https://example.com  ',
        title: '  Slides  ',
      })

      expect(res.json).toMatchObject({ link: 'https://example.com', title: 'Slides' })
    })

    it('clears a url when given an empty string', async () => {
      await api.patch(`/api/anchor-links/${links[0].id}`, { link: 'https://example.com' })

      const res = await api.patch(`/api/anchor-links/${links[0].id}`, { link: '' })

      expect(res.status).toBe(200)
      expect(res.json.link).toBe('')
    })

    it.each([
      ['nothing to update', {}],
      ['a link that is not a string', { link: 123 }],
      ['a title that is not a string', { title: 123 }],
      ['a blank title', { title: '   ' }],
    ])('returns 400 for %s', async (_case, body) => {
      const res = await api.patch(`/api/anchor-links/${links[0].id}`, body)

      expect(res.status).toBe(400)
      expect(res.json.error).toBeTruthy()
    })

    it('returns 404 for an unknown link', async () => {
      const res = await api.patch('/api/anchor-links/nonexistent', {
        link: 'https://example.com',
      })

      expect(res.status).toBe(404)
    })
  })
})
