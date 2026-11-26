import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { users } from '../db/schema/index.ts'
import { createSession, revokeSession } from '../utils/session.ts'
import { readCookie, requireAuth, SESSION_COOKIE_NAME } from '../middleware/requireAuth.ts'

export const authRouter = Router()

// Same cookie settings the team's session system uses: HttpOnly so scripts
// cannot read the token, secure outside development, same-site by default.
function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  }
}

authRouter.post('/login', async (req, res) => {
    const { email, password } = req.body as {
        email?: string
        password?: string
    }

    // Check that both fields have been provided
    if (
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !email.trim() ||
        !password
    ) {
        return res.status(400).json({
            error: 'Email and password are required',
        })
    }

    const normalisedEmail = email.trim().toLowerCase()

    try {
        // Find the user using their email address
        const user = await db.query.users.findFirst({
            where: eq(users.email, normalisedEmail),
        })

        // Check whether the user exists and the password matches
        if (!user || user.password !== password) {
            return res.status(401).json({
                error: 'Invalid email or password',
            })
        }

        // Establish the team's server-side session: store a hashed token and
        // hand the original token back to the browser as an HttpOnly cookie.
        const session = createSession(db, user.id)

        res.cookie(SESSION_COOKIE_NAME, session.token, {
            ...getSessionCookieOptions(),
            expires: new Date(session.expiresAt),
        })

        // Return public user information without the password
        return res.status(200).json({
            user: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                createdAt: user.createdAt,
            },
        })
    } catch (e) {
        console.error(e)

        return res.status(500).json({
            error: 'Something went wrong',
        })
    }
})

// Log out: revoke the session server-side and clear the browser cookie.
authRouter.post('/logout', (req, res) => {
    const token = readCookie(req, SESSION_COOKIE_NAME)

    if (typeof token === 'string') {
        revokeSession(db, token)
    }

    res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions())

    return res.status(200).json({
        message: 'Logout successful',
    })
})

// Resolve the currently authenticated user from the session cookie. The
// Projects page calls this to restore the signed-in user after a refresh.
authRouter.get('/me', requireAuth, (req, res) => {
    return res.status(200).json({
        userId: req.userId,
    })
})
