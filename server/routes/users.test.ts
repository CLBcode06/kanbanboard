
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'

// Use the in-memory database instead of the real database file.
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startTestServer>>

beforeAll(async () => {
  api = await startTestServer()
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
  password: 'Password123!',
}

const grace = {
  firstName: 'Grace',
  lastName: 'Hopper',
  email: 'grace@example.com',
  password: 'Password456!',
}

describe('GET /api/users', () => {
  it('returns an empty list when there are no users', async () => {
    const response = await api.get('/api/users')

    expect(response.status).toBe(200)
    expect(response.json).toEqual([])
  })

  it('returns each user with their posts nested inside', async () => {
    const adaResponse = await api.post('/api/users', ada)
    const graceResponse = await api.post('/api/users', grace)

    expect(adaResponse.status).toBe(201)
    expect(graceResponse.status).toBe(201)

    const adaId = adaResponse.json.user.id

    await api.post('/api/posts', {
      title: 'Hello',
      authorId: adaId,
    })

    const response = await api.get('/api/users')

    expect(response.status).toBe(200)
    expect(response.json).toHaveLength(2)

    const adaResult = response.json.find(
        (user: { email: string }) => user.email === ada.email,
    )

    const graceResult = response.json.find(
        (user: { email: string }) => user.email === grace.email,
    )

    expect(adaResult.posts).toHaveLength(1)
    expect(adaResult.posts[0]).toMatchObject({
      title: 'Hello',
      authorId: adaId,
    })

    expect(graceResult.posts).toEqual([])

    // Password hashes must not be exposed by the GET endpoint.
    expect(adaResult).not.toHaveProperty('password')
    expect(graceResult).not.toHaveProperty('password')
  })
})

describe('POST /api/users', () => {
  it('creates a user and returns it with 201', async () => {
    const response = await api.post('/api/users', ada)

    expect(response.status).toBe(201)
    expect(response.json).toMatchObject({
      message: 'Account created successfully',
      user: {
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
      },
    })

    expect(response.json.user.id).toEqual(expect.any(String))
    expect(response.json.user.createdAt).toEqual(expect.any(String))
    expect(response.json.user).not.toHaveProperty('password')
  })

  it('generates a different UUID for each new user', async () => {
    const first = await api.post('/api/users', ada)
    const second = await api.post('/api/users', grace)

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)

    expect(first.json.user.id).toEqual(expect.any(String))
    expect(second.json.user.id).toEqual(expect.any(String))
    expect(second.json.user.id).not.toBe(first.json.user.id)
  })

  it('normalises email addresses to lowercase', async () => {
    const response = await api.post('/api/users', {
      ...ada,
      email: 'ADA@EXAMPLE.COM',
    })

    expect(response.status).toBe(201)
    expect(response.json.user.email).toBe('ada@example.com')
  })

  it.each([
    ['firstName is missing', {
      lastName: 'Lovelace',
      email: 'ada@example.com',
      password: 'Password123!',
    }],
    ['lastName is missing', {
      firstName: 'Ada',
      email: 'ada@example.com',
      password: 'Password123!',
    }],
    ['email is missing', {
      firstName: 'Ada',
      lastName: 'Lovelace',
      password: 'Password123!',
    }],
    ['password is missing', {
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    }],
    ['firstName is empty', {
      ...ada,
      firstName: '',
    }],
    ['lastName is empty', {
      ...ada,
      lastName: '',
    }],
    ['email is empty', {
      ...ada,
      email: '',
    }],
    ['password is empty', {
      ...ada,
      password: '',
    }],
    ['body is empty', {}],
  ])('returns 400 when %s', async (_label, body) => {
    const response = await api.post('/api/users', body)

    expect(response.status).toBe(400)
    expect(response.json.error).toEqual(expect.any(String))

    // Invalid input must not create a user.
    const users = await api.get('/api/users')
    expect(users.json).toEqual([])
  })

  it('returns 409 when the email is already in use', async () => {
    const first = await api.post('/api/users', ada)

    expect(first.status).toBe(201)

    const second = await api.post('/api/users', {
      ...grace,
      email: ada.email,
    })

    expect(second.status).toBe(409)
    expect(second.json.error).toEqual(expect.any(String))

    const users = await api.get('/api/users')
    expect(users.json).toHaveLength(1)
  })
})

describe('DELETE /api/users/:id', () => {
  it('deletes a user and returns 204 with no body', async () => {
    const created = await api.post('/api/users', ada)

    expect(created.status).toBe(201)

    const userId = created.json.user.id

    const response = await api.delete(`/api/users/${userId}`)

    expect(response.status).toBe(204)
    expect(response.json).toBeUndefined()

    const users = await api.get('/api/users')
    expect(users.json).toEqual([])
  })

  it('deletes the user and their posts through cascade deletion', async () => {
    const adaResponse = await api.post('/api/users', ada)
    const graceResponse = await api.post('/api/users', grace)

    const adaId = adaResponse.json.user.id
    const graceId = graceResponse.json.user.id

    await api.post('/api/posts', {
      title: 'Ada post',
      authorId: adaId,
    })

    await api.post('/api/posts', {
      title: 'Grace post',
      authorId: graceId,
    })

    await api.delete(`/api/users/${adaId}`)

    const remaining = (await api.get('/api/users')).json

    expect(remaining).toHaveLength(1)
    expect(remaining[0]).toMatchObject({
      firstName: 'Grace',
      lastName: 'Hopper',
      email: 'grace@example.com',
    })

    expect(
        remaining[0].posts.map((post: { title: string }) => post.title),
    ).toEqual(['Grace post'])
  })
})
