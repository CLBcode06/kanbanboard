
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { db, resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'
import { users } from '../db/schema/index.ts'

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
  it('rejects public access to the user list', async () => {
    const response = await api.get('/api/users')

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Access to the user list is not permitted',
    })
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

  it('stores a scrypt password hash instead of the original password', async () => {
    const response = await api.post('/api/users', ada)

    expect(response.status).toBe(201)

    const [storedUser] = await db
        .select({
          password: users.password,
        })
        .from(users)

    expect(storedUser.password).toMatch(/^scrypt:[a-f0-9]+:[a-f0-9]+$/)
    expect(storedUser.password).not.toBe(ada.password)
    expect(response.json.user).not.toHaveProperty('password')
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

    // Verify directly against the test database.
    const storedUsers = await db.select().from(users)
    expect(storedUsers).toHaveLength(0)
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

    const storedUsers = await db.select().from(users)
    expect(storedUsers).toHaveLength(1)
  })
})

describe('DELETE /api/users/:id', () => {
  it('rejects account deletion without authentication', async () => {
    const response = await api.delete(
        '/api/users/00000000-0000-0000-0000-000000000000',
    )

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Account deletion is unavailable until authentication is implemented',
    })
  })

  it('does not delete an existing user', async () => {
    const created = await api.post('/api/users', ada)

    expect(created.status).toBe(201)

    const userId = created.json.user.id

    const response = await api.delete(`/api/users/${userId}`)

    expect(response.status).toBe(403)

    const storedUsers = await db.select().from(users)

    expect(storedUsers).toHaveLength(1)
    expect(storedUsers[0].id).toBe(userId)
  })
})
