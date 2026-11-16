
import { randomUUID } from 'node:crypto'
import {
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest'

import { db, resetDb } from '../test/testDb.ts'
import { users, sessions } from '../db/schema/index.ts'

import {
    generateSessionToken,
    hashSessionToken,
    isValidSessionToken,
    createSession,
    getSession,
    revokeSession,
    revokeAllUserSessions,
    deleteExpiredSessions,
} from './session.ts'

import { eq } from 'drizzle-orm'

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

describe('Session utility', () => {
    beforeEach(() => {
        resetDb()
    })

    describe('generateSessionToken', () => {
        it('generates a token with the expected format', () => {
            const token = generateSessionToken()

            expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
        })

        it('generates unique tokens', () => {
            const firstToken = generateSessionToken()
            const secondToken = generateSessionToken()

            expect(firstToken).not.toBe(secondToken)
        })
    })

    describe('hashSessionToken', () => {
        it('generates a consistent SHA-256 hash', () => {
            const token = generateSessionToken()

            expect(hashSessionToken(token)).toBe(hashSessionToken(token))
        })

        it('returns a 64-character hexadecimal hash', () => {
            const hash = hashSessionToken(generateSessionToken())

            expect(hash).toMatch(/^[a-f0-9]{64}$/)
        })

        it('does not return the original token', () => {
            const token = generateSessionToken()

            expect(hashSessionToken(token)).not.toBe(token)
        })
    })

    describe('isValidSessionToken', () => {
        it('accepts a correctly generated token', () => {
            expect(isValidSessionToken(generateSessionToken())).toBe(true)
        })

        it('rejects an empty token', () => {
            expect(isValidSessionToken('')).toBe(false)
        })

        it('rejects a token with an invalid length', () => {
            expect(isValidSessionToken('short-token')).toBe(false)
        })

        it('rejects invalid characters', () => {
            expect(isValidSessionToken('!'.repeat(43))).toBe(false)
        })
    })

    describe('createSession', () => {
        it('creates and stores a session', () => {
            const userId = createTestUser()

            const result = createSession(db, userId)

            const storedSession = db
                .select()
                .from(sessions)
                .get()

            expect(result.token).toBeTruthy()
            expect(isValidSessionToken(result.token)).toBe(true)
            expect(storedSession).toBeDefined()

            expect(storedSession?.tokenHash).toBe(
                hashSessionToken(result.token),
            )

            expect(storedSession?.tokenHash).not.toBe(result.token)
            expect(storedSession?.userId).toBe(userId)
        })

        it('sets the session expiry approximately seven days ahead', () => {
            const userId = createTestUser()
            const beforeCreation = Date.now()

            const result = createSession(db, userId)

            const expectedDuration = 7 * 24 * 60 * 60 * 1000

            expect(result.expiresAt).toBeGreaterThanOrEqual(
                beforeCreation + expectedDuration,
            )

            expect(result.expiresAt).toBeLessThanOrEqual(
                Date.now() + expectedDuration,
            )
        })
    })

    describe('getSession', () => {
        it('retrieves a valid session', () => {
            const userId = createTestUser()
            const created = createSession(db, userId)

            const result = getSession(db, created.token)

            expect(result).toEqual({
                userId,
                expiresAt: created.expiresAt,
            })
        })

        it('rejects an invalid token format', () => {
            expect(getSession(db, 'invalid-token')).toBeNull()
        })

        it('rejects a token that does not exist', () => {
            expect(
                getSession(db, generateSessionToken()),
            ).toBeNull()
        })

        it('deletes and rejects an expired session', () => {
            const userId = createTestUser()
            const created = createSession(db, userId)
            const tokenHash = hashSessionToken(created.token)

            db.update(sessions)
                .set({ expiresAt: Date.now() - 1000 })
                .where(eq(sessions.tokenHash, tokenHash))
                .run()

            const result = getSession(db, created.token)

            expect(result).toBeNull()

            const storedSession = db
                .select()
                .from(sessions)
                .where(eq(sessions.tokenHash, tokenHash))
                .get()

            expect(storedSession).toBeUndefined()
        })
    })

    describe('revokeSession', () => {
        it('deletes an existing session', () => {
            const userId = createTestUser()
            const created = createSession(db, userId)

            revokeSession(db, created.token)

            expect(getSession(db, created.token)).toBeNull()
        })

        it('does nothing when given an invalid token', () => {
            expect(() => {
                revokeSession(db, 'invalid-token')
            }).not.toThrow()
        })
    })

    describe('revokeAllUserSessions', () => {
        it('deletes every session belonging to a user', () => {
            const userId = createTestUser()

            const first = createSession(db, userId)
            const second = createSession(db, userId)

            revokeAllUserSessions(db, userId)

            expect(getSession(db, first.token)).toBeNull()
            expect(getSession(db, second.token)).toBeNull()
        })

        it('does not delete sessions belonging to another user', () => {
            const firstUserId = createTestUser()
            const secondUserId = createTestUser()

            const firstSession = createSession(db, firstUserId)
            const secondSession = createSession(db, secondUserId)

            revokeAllUserSessions(db, firstUserId)

            expect(getSession(db, firstSession.token)).toBeNull()
            expect(getSession(db, secondSession.token)).not.toBeNull()
        })
    })

    describe('deleteExpiredSessions', () => {
        it('deletes expired sessions but preserves active sessions', () => {
            const userId = createTestUser()

            const expiredSession = createSession(db, userId)
            const activeSession = createSession(db, userId)

            db.update(sessions)
                .set({ expiresAt: Date.now() - 1000 })
                .where(
                    eq(
                        sessions.tokenHash,
                        hashSessionToken(expiredSession.token),
                    ),
                )
                .run()

            deleteExpiredSessions(db)

            expect(getSession(db, expiredSession.token)).toBeNull()
            expect(getSession(db, activeSession.token)).not.toBeNull()
        })
    })
})
