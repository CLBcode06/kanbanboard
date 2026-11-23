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

const ada = { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', password: 'pw-ada' }
const grace = {
  firstName: 'Grace',
  lastName: 'Hopper',
  email: 'grace@example.com',
  password: 'pw-grace',
}

describe('GET /api/users', () => {
  it('returns an empty list when there are no users', async () => {
    const res = await api.get('/api/users')
    expect(res.status).toBe(200)
    expect(res.json).toEqual([])
  })

  it('returns each user with their posts nested inside', async () => {
    const { json: adaUser } = await api.post('/api/users', ada)
    await api.post('/api/users', grace)
    await api.post('/api/posts', { title: 'Hello', authorId: adaUser.id })

    const res = await api.get('/api/users')

    expect(res.status).toBe(200)
    expect(res.json).toHaveLength(2)
    const adaResult = res.json.find((u: { firstName: string }) => u.firstName === 'Ada')
    const graceResult = res.json.find((u: { firstName: string }) => u.firstName === 'Grace')
    expect(adaResult.posts).toHaveLength(1)
    expect(adaResult.posts[0]).toMatchObject({ title: 'Hello', authorId: adaUser.id })
    expect(graceResult.posts).toEqual([])
  })

  it('never includes passwords', async () => {
    await api.post('/api/users', ada)
    const res = await api.get('/api/users')
    expect(res.json[0]).not.toHaveProperty('password')
  })
})

describe('GET /api/users/:id', () => {
  it('returns the requested user, not just the first one', async () => {
    await api.post('/api/users', ada)
    const { json: graceUser } = await api.post('/api/users', grace)

    const res = await api.get(`/api/users/${graceUser.id}`)

    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ id: graceUser.id, firstName: 'Grace', posts: [] })
    expect(res.json).not.toHaveProperty('password')
  })

  it('returns 404 when the user does not exist', async () => {
    const res = await api.get('/api/users/does-not-exist')
    expect(res.status).toBe(404)
    expect(res.json).toEqual({ error: 'User not found' })
  })
})

describe('POST /api/users', () => {
  it('creates a user and returns it with 201, without the password', async () => {
    const res = await api.post('/api/users', ada)

    expect(res.status).toBe(201)
    expect(res.json).toMatchObject({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    })
    expect(res.json.id).toEqual(expect.any(String))
    expect(res.json.createdAt).toEqual(expect.any(String))
    expect(res.json).not.toHaveProperty('password')
  })

  it('gives each new user a unique id', async () => {
    const a = await api.post('/api/users', ada)
    const b = await api.post('/api/users', grace)
    expect(a.json.id).not.toBe(b.json.id)
  })

  it('trims and lowercases the email before saving', async () => {
    const res = await api.post('/api/users', { ...ada, email: '  ADA@Example.com ' })
    expect(res.status).toBe(201)
    expect(res.json.email).toBe('ada@example.com')
  })

  it.each([
    ['firstName is missing', { ...ada, firstName: undefined }],
    ['lastName is missing', { ...ada, lastName: undefined }],
    ['email is missing', { ...ada, email: undefined }],
    ['password is missing', { ...ada, password: undefined }],
    ['firstName is empty', { ...ada, firstName: '' }],
    ['email is empty', { ...ada, email: '' }],
    ['body is empty', {}],
  ])('returns 400 when %s', async (_label, body) => {
    const res = await api.post('/api/users', body)

    expect(res.status).toBe(400)
    expect(res.json).toEqual({ error: 'firstName, lastName, email, and password are required' })
    expect((await api.get('/api/users')).json).toEqual([]) // nothing was saved
  })

  it('returns 409 when the email is already in use', async () => {
    await api.post('/api/users', ada)

    const res = await api.post('/api/users', { ...grace, email: 'ada@example.com' })

    expect(res.status).toBe(409)
    expect(res.json).toEqual({ error: 'That email is already in use' })
    expect((await api.get('/api/users')).json).toHaveLength(1)
  })

  it('treats emails that differ only by case as duplicates', async () => {
    await api.post('/api/users', ada)
    const res = await api.post('/api/users', { ...grace, email: 'ADA@example.com' })
    expect(res.status).toBe(409)
  })
})

describe('DELETE /api/users/:id', () => {
  it('deletes the user and returns 204 with no body', async () => {
    const { json: user } = await api.post('/api/users', ada)

    const res = await api.delete(`/api/users/${user.id}`)

    expect(res.status).toBe(204)
    expect(res.json).toBeUndefined()
    expect((await api.get('/api/users')).json).toEqual([])
  })

  it("also deletes the user's posts (cascade)", async () => {
    const { json: user } = await api.post('/api/users', ada)
    const { json: other } = await api.post('/api/users', grace)
    await api.post('/api/posts', { title: 'Ada post', authorId: user.id })
    await api.post('/api/posts', { title: 'Grace post', authorId: other.id })

    await api.delete(`/api/users/${user.id}`)

    const remaining = (await api.get('/api/users')).json
    expect(remaining).toHaveLength(1)
    expect(remaining[0].firstName).toBe('Grace')
    expect(remaining[0].posts.map((p: { title: string }) => p.title)).toEqual(['Grace post'])
  })

  it('still returns 204 when the user does not exist', async () => {
    const res = await api.delete('/api/users/999')
    expect(res.status).toBe(204)
  })
})
