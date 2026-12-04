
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

const ada = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    password: 'pw-ada',
}

// Create a registered user before testing login
async function registerAda() {
    return api.post('/api/users', ada)
}

describe('POST /api/auth/login', () => {
    it('logs in a user with correct credentials and returns 200', async () => {
        const { json: registeredUser } = await registerAda()

        const res = await api.post('/api/auth/login', {
            email: ada.email,
            password: ada.password,
        })

        expect(res.status).toBe(200)
        expect(res.json.user).toMatchObject({
            id: registeredUser.id,
            firstName: 'Ada',
            lastName: 'Lovelace',
            email: 'ada@example.com',
        })
    })

    it('returns the user creation date after successful login', async () => {
        await registerAda()

        const res = await api.post('/api/auth/login', {
            email: ada.email,
            password: ada.password,
        })

        expect(res.status).toBe(200)
        expect(res.json.user.createdAt).toEqual(expect.any(String))
    })

    it('does not return the user password', async () => {
        await registerAda()

        const res = await api.post('/api/auth/login', {
            email: ada.email,
            password: ada.password,
        })

        expect(res.status).toBe(200)
        expect(res.json.user).not.toHaveProperty('password')
    })

    it('returns 401 when the password is incorrect', async () => {
        await registerAda()

        const res = await api.post('/api/auth/login', {
            email: ada.email,
            password: 'wrong-password',
        })

        expect(res.status).toBe(401)
        expect(res.json).toEqual({
            error: 'Invalid email or password',
        })
    })

    it('returns 401 when the email does not exist', async () => {
        const res = await api.post('/api/auth/login', {
            email: 'unknown@example.com',
            password: 'pw-ada',
        })

        expect(res.status).toBe(401)
        expect(res.json).toEqual({
            error: 'Invalid email or password',
        })
    })

    it('trims whitespace and ignores email capitalisation', async () => {
        await registerAda()

        const res = await api.post('/api/auth/login', {
            email: '  ADA@Example.com  ',
            password: ada.password,
        })

        expect(res.status).toBe(200)
        expect(res.json.user.email).toBe('ada@example.com')
    })

    it.each([
        ['email is missing', { password: ada.password }],
        ['password is missing', { email: ada.email }],
        ['email is empty', { email: '', password: ada.password }],
        ['password is empty', { email: ada.email, password: '' }],
        ['body is empty', {}],
    ])('returns 400 when %s', async (_label, body) => {
        const res = await api.post('/api/auth/login', body)

        expect(res.status).toBe(400)
        expect(res.json).toEqual({
            error: 'Email and password are required',
        })
    })

    it('returns 400 when email or password is not a string', async () => {
        const res = await api.post('/api/auth/login', {
            email: 123,
            password: 'pw-ada',
        })

        expect(res.status).toBe(400)
        expect(res.json).toEqual({
            error: 'Email and password are required',
        })
    })
})

describe('POST /api/auth/logout', () => {
    it('invalidates the session so /me rejects the token afterwards', async () => {
        await registerAda()
        const { json: login } = await api.post('/api/auth/login', {
            email: ada.email,
            password: ada.password,
        })
        const token = login.token as string

        const logoutRes = await api.post('/api/auth/logout', undefined, {
            Authorization: `Bearer ${token}`,
        })
        expect(logoutRes.status).toBe(204)

        const meRes = await api.get('/api/auth/me', {
            Authorization: `Bearer ${token}`,
        })
        expect(meRes.status).toBe(401)
    })

    it('returns 204 without a token (idempotent logout)', async () => {
        const res = await api.post('/api/auth/logout')
        expect(res.status).toBe(204)
    })
})
