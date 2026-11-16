
import {
    createHash,
    randomBytes,
} from 'node:crypto'

import {
    eq,
    lt,
} from 'drizzle-orm'

import type { db } from '../db/index.ts'
import { sessions } from '../db/schema/index.ts'

// Session lifetime: 7 days.
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000

// A 32-byte token encoded as base64url is 43 characters.
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

type SessionDatabase = typeof db

/**
 * Generate a cryptographically secure session token.
 */
export function generateSessionToken(): string {
    return randomBytes(32).toString('base64url')
}

/**
 * Hash a session token using SHA-256.
 * Only the hash should ever be stored in the database.
 */
export function hashSessionToken(token: string): string {
    return createHash('sha256')
        .update(token)
        .digest('hex')
}

/**
 * Check whether a token has the expected format.
 */
export function isValidSessionToken(token: string): boolean {
    return SESSION_TOKEN_PATTERN.test(token)
}

/**
 * Create and store a new session.
 * Returns the original token once so it can be sent
 * to the browser as an HttpOnly cookie.
 */
export function createSession(
    database: SessionDatabase,
    userId: string,
) {
    const token = generateSessionToken()
    const tokenHash = hashSessionToken(token)
    const expiresAt = Date.now() + SESSION_DURATION_MS

    database.insert(sessions).values({
        tokenHash,
        userId,
        expiresAt,
    }).run()

    return {
        token,
        expiresAt,
    }
}

/**
 * Retrieve a valid session using its original token.
 * Expired sessions are deleted automatically.
 */
export function getSession(
    database: SessionDatabase,
    token: string,
) {
    if (!isValidSessionToken(token)) {
        return null
    }

    const tokenHash = hashSessionToken(token)

    const session = database
        .select()
        .from(sessions)
        .where(eq(sessions.tokenHash, tokenHash))
        .get()

    if (!session) {
        return null
    }

    if (session.expiresAt <= Date.now()) {
        database
            .delete(sessions)
            .where(eq(sessions.tokenHash, tokenHash))
            .run()

        return null
    }

    return {
        userId: session.userId,
        expiresAt: session.expiresAt,
    }
}

/**
 * Revoke an individual session.
 */
export function revokeSession(
    database: SessionDatabase,
    token: string,
): void {
    if (!isValidSessionToken(token)) {
        return
    }

    const tokenHash = hashSessionToken(token)

    database
        .delete(sessions)
        .where(eq(sessions.tokenHash, tokenHash))
        .run()
}

/**
 * Revoke every session belonging to a user.
 */
export function revokeAllUserSessions(
    database: SessionDatabase,
    userId: string,
): void {
    database
        .delete(sessions)
        .where(eq(sessions.userId, userId))
        .run()
}

/**
 * Remove all expired sessions from the database.
 */
export function deleteExpiredSessions(
    database: SessionDatabase,
): void {
    database
        .delete(sessions)
        .where(lt(sessions.expiresAt, Date.now()))
        .run()
}
