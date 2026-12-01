import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { sessions } from '../db/schema/index.ts'

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000 // 7 days

export function createSession(userId: string) {
    const token = randomBytes(32).toString('hex')

    const expiresAt = Date.now() + SESSION_DURATION

    db.insert(sessions)
        .values({
            userId,
            token,
            expiresAt,
        })
        .run()

    return token
}

export function getSession(token: string) {
    const session = db
        .select()
        .from(sessions)
        .where(eq(sessions.token, token))
        .get()

    if (!session) return null

    if (session.expiresAt <= Date.now()) {
        db.delete(sessions)
            .where(eq(sessions.token, token))
            .run()

        return null
    }

    return session
}

export function deleteSession(token: string) {
    db.delete(sessions)
        .where(eq(sessions.token, token))
        .run()
}