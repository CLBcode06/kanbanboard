
import type {
    Request,
    Response,
    NextFunction,
} from 'express'

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest'

// Replace the production database with the in-memory test database.
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

import { eq } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'

import { db, resetDb } from '../test/testDb.ts'
import { users, sessions } from '../db/schema/index.ts'

import {
    createSession,
    generateSessionToken,
    hashSessionToken,
} from '../utils/session.ts'

import {
    requireAuth,
    SESSION_COOKIE_NAME,
} from './requireAuth.ts'

// Create a test user in the in-memory database.
function createTestUser() {
    const id = randomUUID()

    db.insert(users).values({
        id,
        firstName: 'Test',
        lastName: 'User',
        email: `${id}@example.com`,
        password: 'test-password-hash',
    }).run()

    return id
}

// Create mock Express request, response and next objects.
function createMocks(cookies: Record<string, unknown> = {}) {
    const req = {
        cookies,
        userId: undefined,
    } as unknown as Request

    const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
    } as unknown as Response

    const next = vi.fn() as NextFunction

    return {
        req,
        res,
        next,
    }
}

describe('requireAuth middleware', () => {
    beforeEach(() => {
        resetDb()
        vi.clearAllMocks()
    })

    it('rejects requests without a session cookie', () => {
        const { req, res, next } = createMocks()

        requireAuth(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)

        expect(res.json).toHaveBeenCalledWith({
            error: 'Authentication required',
        })

        expect(next).not.toHaveBeenCalled()
    })

    it('rejects an empty session cookie', () => {
        const { req, res, next } = createMocks({
            [SESSION_COOKIE_NAME]: '',
        })

        requireAuth(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(next).not.toHaveBeenCalled()
    })

    it('rejects a non-string session cookie', () => {
        const { req, res, next } = createMocks({
            [SESSION_COOKIE_NAME]: ['invalid-token'],
        })

        requireAuth(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(next).not.toHaveBeenCalled()
    })

    it('rejects an invalid session token', () => {
        const { req, res, next } = createMocks({
            [SESSION_COOKIE_NAME]: 'invalid-token',
        })

        requireAuth(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)

        expect(res.json).toHaveBeenCalledWith({
            error: 'Invalid or expired session',
        })

        expect(next).not.toHaveBeenCalled()
    })

    it('rejects a validly formatted token that does not exist', () => {
        const token = generateSessionToken()

        const { req, res, next } = createMocks({
            [SESSION_COOKIE_NAME]: token,
        })

        requireAuth(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(next).not.toHaveBeenCalled()
    })

    it('rejects expired sessions', () => {
        const userId = createTestUser()
        const session = createSession(db, userId)

        // Expire the session manually.
        db.update(sessions)
            .set({
                expiresAt: Date.now() - 1000,
            })
            .where(
                eq(
                    sessions.tokenHash,
                    hashSessionToken(session.token),
                ),
            )
            .run()

        const { req, res, next } = createMocks({
            [SESSION_COOKIE_NAME]: session.token,
        })

        requireAuth(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)

        expect(res.json).toHaveBeenCalledWith({
            error: 'Invalid or expired session',
        })

        expect(next).not.toHaveBeenCalled()
    })

    it('rejects revoked sessions', () => {
        const userId = createTestUser()
        const session = createSession(db, userId)

        // Delete the session from the database.
        db.delete(sessions)
            .where(
                eq(
                    sessions.tokenHash,
                    hashSessionToken(session.token),
                ),
            )
            .run()

        const { req, res, next } = createMocks({
            [SESSION_COOKIE_NAME]: session.token,
        })

        requireAuth(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(next).not.toHaveBeenCalled()
    })

    it('allows requests with a valid session', () => {
        const userId = createTestUser()
        const session = createSession(db, userId)

        const { req, res, next } = createMocks({
            [SESSION_COOKIE_NAME]: session.token,
        })

        requireAuth(req, res, next)

        expect(req.userId).toBe(userId)
        expect(next).toHaveBeenCalledOnce()
        expect(res.status).not.toHaveBeenCalled()
        expect(res.json).not.toHaveBeenCalled()
    })

    it('uses the session cookie name consistently', () => {
        expect(SESSION_COOKIE_NAME).toBe('session')
    })
})
