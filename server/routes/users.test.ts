import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Use the in-memory database instead of the real database file.
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

import { db, resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'
import { users, sessions } from '../db/schema/index.ts'

let api: Awaited<ReturnType<typeof startTestServer>>

beforeAll(async () => {
  api = await startTestServer()
})

afterAll(async () => {
  await api.close()
})

beforeEach(() => {
  resetDb()
  api.clearCookies()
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

// Register a test account for authentication tests.
async function createTestAccount() {
  const response = await api.post('/api/users', ada)

  expect(response.status).toBe(201)

  return response.json.user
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
    [
      'firstName is missing',
      {
        lastName: 'Lovelace',
        email: 'ada@example.com',
        password: 'Password123!',
      },
    ],
    [
      'lastName is missing',
      {
        firstName: 'Ada',
        email: 'ada@example.com',
        password: 'Password123!',
      },
    ],
    [
      'email is missing',
      {
        firstName: 'Ada',
        lastName: 'Lovelace',
        password: 'Password123!',
      },
    ],
    [
      'password is missing',
      {
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
      },
    ],
    [
      'firstName is empty',
      {
        ...ada,
        firstName: '',
      },
    ],
    [
      'lastName is empty',
      {
        ...ada,
        lastName: '',
      },
    ],
    [
      'email is empty',
      {
        ...ada,
        email: '',
      },
    ],
    [
      'password is empty',
      {
        ...ada,
        password: '',
      },
    ],
    ['body is empty', {}],
  ])('returns 400 when %s', async (_label, body) => {
    const response = await api.post('/api/users', body)

    expect(response.status).toBe(400)
    expect(response.json.error).toEqual(expect.any(String))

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

describe('POST /api/users/login', () => {
  it('logs in a user with valid credentials', async () => {
    const registeredUser = await createTestAccount()

    const response = await api.post('/api/users/login', {
      email: ada.email,
      password: ada.password,
    })

    expect(response.status).toBe(200)

    expect(response.json).toMatchObject({
      message: 'Login successful',
      user: {
        id: registeredUser.id,
        firstName: ada.firstName,
        lastName: ada.lastName,
        email: ada.email,
      },
    })

    expect(response.json.user).not.toHaveProperty('password')
    expect(response.json).not.toHaveProperty('token')
  })

  it('sets an HttpOnly session cookie after successful login', async () => {
    await createTestAccount()

    const response = await api.post('/api/users/login', {
      email: ada.email,
      password: ada.password,
    })

    expect(response.status).toBe(200)
    expect(response.setCookie).toEqual(expect.any(String))

    expect(response.setCookie).toMatch(/session=/i)
    expect(response.setCookie).toMatch(/HttpOnly/i)
    expect(response.setCookie).toMatch(/SameSite=Lax/i)
    expect(response.setCookie).toMatch(/Path=\//i)
    expect(response.setCookie).toMatch(/Expires=/i)
  })

  it('stores only the session token hash in the database', async () => {
    await createTestAccount()

    const response = await api.post('/api/users/login', {
      email: ada.email,
      password: ada.password,
    })

    expect(response.status).toBe(200)

    const cookieMatch = response.setCookie?.match(/session=([^;]+)/)

    expect(cookieMatch).not.toBeNull()

    const sessionToken = cookieMatch![1]

    const storedSessions = await db.select().from(sessions)

    expect(storedSessions).toHaveLength(1)

    expect(storedSessions[0].tokenHash).not.toBe(sessionToken)
    expect(storedSessions[0].tokenHash).toMatch(/^[a-f0-9]{64}$/)

    // The session token must not be returned in the JSON response.
    expect(JSON.stringify(response.json)).not.toContain(sessionToken)
  })

  it('rejects an incorrect password', async () => {
    await createTestAccount()

    const response = await api.post('/api/users/login', {
      email: ada.email,
      password: 'WrongPassword123!',
    })

    expect(response.status).toBe(401)

    expect(response.json).toEqual({
      error: 'Invalid email or password',
    })

    const storedSessions = await db.select().from(sessions)
    expect(storedSessions).toHaveLength(0)
  })

  it('rejects an email address that does not exist', async () => {
    const response = await api.post('/api/users/login', {
      email: 'unknown@example.com',
      password: 'Password123!',
    })

    expect(response.status).toBe(401)

    expect(response.json).toEqual({
      error: 'Invalid email or password',
    })
  })

  it('uses the same error for unknown emails and incorrect passwords', async () => {
    await createTestAccount()

    const wrongPassword = await api.post('/api/users/login', {
      email: ada.email,
      password: 'WrongPassword123!',
    })

    const unknownEmail = await api.post('/api/users/login', {
      email: 'unknown@example.com',
      password: 'Password123!',
    })

    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)

    expect(wrongPassword.json).toEqual(unknownEmail.json)
  })

  it.each([
    [
      'email is missing',
      {
        password: 'Password123!',
      },
    ],
    [
      'password is missing',
      {
        email: 'ada@example.com',
      },
    ],
    [
      'email is empty',
      {
        email: '',
        password: 'Password123!',
      },
    ],
    [
      'password is empty',
      {
        email: 'ada@example.com',
        password: '',
      },
    ],
    ['body is empty', {}],
  ])('returns 400 when %s', async (_label, body) => {
    const response = await api.post('/api/users/login', body)

    expect(response.status).toBe(400)
    expect(response.json.error).toEqual(expect.any(String))

    const storedSessions = await db.select().from(sessions)
    expect(storedSessions).toHaveLength(0)
  })

  it('normalises login email addresses to lowercase', async () => {
    await createTestAccount()

    const response = await api.post('/api/users/login', {
      email: 'ADA@EXAMPLE.COM',
      password: ada.password,
    })

    expect(response.status).toBe(200)
    expect(response.json.user.email).toBe('ada@example.com')
  })
})

describe('POST /api/users/logout', () => {
  it('revokes the current session', async () => {
    await createTestAccount()

    const login = await api.post('/api/users/login', {
      email: ada.email,
      password: ada.password,
    })

    expect(login.status).toBe(200)

    const sessionsBeforeLogout = await db.select().from(sessions)
    expect(sessionsBeforeLogout).toHaveLength(1)

    const logout = await api.post('/api/users/logout')

    expect(logout.status).toBe(200)

    expect(logout.json).toEqual({
      message: 'Logout successful',
    })

    const sessionsAfterLogout = await db.select().from(sessions)
    expect(sessionsAfterLogout).toHaveLength(0)
  })

  it('clears the session cookie when logging out', async () => {
    await createTestAccount()

    await api.post('/api/users/login', {
      email: ada.email,
      password: ada.password,
    })

    const logout = await api.post('/api/users/logout')

    expect(logout.status).toBe(200)
    expect(logout.setCookie).toEqual(expect.any(String))

    expect(logout.setCookie).toMatch(/session=/i)
    expect(logout.setCookie).toMatch(/Expires=/i)
  })

  it('allows logout when no session cookie is present', async () => {
    const response = await api.post('/api/users/logout')

    expect(response.status).toBe(200)

    expect(response.json).toEqual({
      message: 'Logout successful',
    })
  })
})

describe('DELETE /api/users/:id', () => {
  it('rejects account deletion without authentication', async () => {
    const response = await api.delete('/api/users/00000000-0000-0000-0000-000000000000')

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

// ========================================
// TRUSTED ORIGIN VALIDATION
// ========================================

describe('Trusted Origin validation', () => {
  it.each([
    ['registration', () => api.post('/api/users', ada, 'https://evil.example')],
    [
      'login',
      () =>
        api.post(
          '/api/users/login',
          {
            email: ada.email,
            password: ada.password,
          },
          'https://evil.example',
        ),
    ],
    ['logout', () => api.post('/api/users/logout', undefined, 'https://evil.example')],
    [
      'account deletion',
      () => api.delete('/api/users/00000000-0000-0000-0000-000000000000', 'https://evil.example'),
    ],
  ])('rejects %s requests from an untrusted origin', async (_label, makeRequest) => {
    const response = await makeRequest()

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Request origin is not permitted',
    })
  })

  it.each([
    ['registration', () => api.post('/api/users', ada, null)],
    [
      'login',
      () =>
        api.post(
          '/api/users/login',
          {
            email: ada.email,
            password: ada.password,
          },
          null,
        ),
    ],
    ['logout', () => api.post('/api/users/logout', undefined, null)],
    ['account deletion', () => api.delete('/api/users/00000000-0000-0000-0000-000000000000', null)],
  ])('rejects %s requests without an Origin header', async (_label, makeRequest) => {
    const response = await makeRequest()

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Request origin could not be verified',
    })
  })
})
