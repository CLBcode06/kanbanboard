import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'

// Swap the real database file for an in-memory one
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startTestServer>>

beforeAll(async () => {
  api = await startTestServer()
})
afterAll(() => api.close())
beforeEach(() => resetDb())

describe('GET /api/users', () => {
  it('returns an empty list when there are no users', async () => {
    const res = await api.get('/api/users')
    expect(res.status).toBe(200)
    expect(res.json).toEqual([])
  })

  it('returns each user with their posts nested inside', async () => {
    const { json: ada } = await api.post('/api/users', { name: 'Ada', email: 'ada@example.com' })
    await api.post('/api/users', { name: 'Grace', email: 'grace@example.com' })
    await api.post('/api/posts', { title: 'Hello', authorId: ada.id })

    const res = await api.get('/api/users')

    expect(res.status).toBe(200)
    expect(res.json).toHaveLength(2)
    const adaResult = res.json.find((u: { name: string }) => u.name === 'Ada')
    const graceResult = res.json.find((u: { name: string }) => u.name === 'Grace')
    expect(adaResult.posts).toHaveLength(1)
    expect(adaResult.posts[0]).toMatchObject({ title: 'Hello', authorId: ada.id })
    expect(graceResult.posts).toEqual([])
  })
})

describe('POST /api/users', () => {
  it('creates a user and returns it with 201', async () => {
    const res = await api.post('/api/users', { name: 'Ada', email: 'ada@example.com' })

    expect(res.status).toBe(201)
    expect(res.json).toMatchObject({ id: 1, name: 'Ada', email: 'ada@example.com' })
    expect(res.json.createdAt).toEqual(expect.any(String))
  })

  it('gives each new user a new id', async () => {
    const a = await api.post('/api/users', { name: 'Ada', email: 'ada@example.com' })
    const b = await api.post('/api/users', { name: 'Grace', email: 'grace@example.com' })
    expect(b.json.id).toBe(a.json.id + 1)
  })

  it.each([
    ['name is missing', { email: 'ada@example.com' }],
    ['email is missing', { name: 'Ada' }],
    ['name is empty', { name: '', email: 'ada@example.com' }],
    ['email is empty', { name: 'Ada', email: '' }],
    ['body is empty', {}],
  ])('returns 400 when %s', async (_label, body) => {
    const res = await api.post('/api/users', body)

    expect(res.status).toBe(400)
    expect(res.json).toEqual({ error: 'name and email are required' })
    expect((await api.get('/api/users')).json).toEqual([]) // nothing was saved
  })

  it('returns 409 when the email is already in use', async () => {
    await api.post('/api/users', { name: 'Ada', email: 'ada@example.com' })

    const res = await api.post('/api/users', { name: 'Someone else', email: 'ada@example.com' })

    expect(res.status).toBe(409)
    expect(res.json).toEqual({ error: 'That email is already in use' })
    expect((await api.get('/api/users')).json).toHaveLength(1)
  })
})

describe('DELETE /api/users/:id', () => {
  it('deletes the user and returns 204 with no body', async () => {
    const { json: user } = await api.post('/api/users', { name: 'Ada', email: 'ada@example.com' })

    const res = await api.delete(`/api/users/${user.id}`)

    expect(res.status).toBe(204)
    expect(res.json).toBeUndefined()
    expect((await api.get('/api/users')).json).toEqual([])
  })

  it("also deletes the user's posts (cascade)", async () => {
    const { json: user } = await api.post('/api/users', { name: 'Ada', email: 'ada@example.com' })
    const { json: other } = await api.post('/api/users', { name: 'Grace', email: 'g@example.com' })
    await api.post('/api/posts', { title: 'Ada post', authorId: user.id })
    await api.post('/api/posts', { title: 'Grace post', authorId: other.id })

    await api.delete(`/api/users/${user.id}`)

    const remaining = (await api.get('/api/users')).json
    expect(remaining).toHaveLength(1)
    expect(remaining[0].name).toBe('Grace')
    expect(remaining[0].posts.map((p: { title: string }) => p.title)).toEqual(['Grace post'])
  })

  it('still returns 204 when the user does not exist', async () => {
    const res = await api.delete('/api/users/999')
    expect(res.status).toBe(204)
  })
})
