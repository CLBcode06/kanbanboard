
import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { users } from '../db/schema/index.ts'
import { createSession, deleteSession, getSession } from '../utils/session.ts'
import {
  verifyPassword,
  isPasswordHash,
  hashPassword,
} from '../utils/password.ts'

export const authRouter = Router()

// Login and create a session
authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body as {
    email?: string
    password?: string
  }

  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({
      error: 'Email and password are required',
    })
  }

  const normalisedEmail = email.trim().toLowerCase()

  try {
    const user = await db.query.users.findFirst({
      where: eq(users.email, normalisedEmail),
    })

    // Check the submitted password against the stored password
    // Supports existing plaintext passwords temporarily
    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password',
      })
    }

    const passwordMatches = isPasswordHash(user.password)
        ? await verifyPassword(password, user.password)
        : user.password === password

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Invalid email or password',
      })
    }

    // Upgrade an existing plaintext password to a secure hash
    if (!isPasswordHash(user.password)) {
      const hashedPassword = await hashPassword(password)

      await db
          .update(users)
          .set({ password: hashedPassword })
          .where(eq(users.id, user.id))
    }

    const token = createSession(user.id)

    return res.status(200).json({
      token,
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

// Invalidate the session identified by the request's Bearer token.
// Always succeeds (idempotent) so logging out without a token is harmless.
authRouter.post('/logout', (req, res) => {
  const authHeader = req.headers.authorization

  if (authHeader && authHeader.startsWith('Bearer ')) {
    deleteSession(authHeader.substring(7))
  }

  return res.status(204).send()
})

// Restore the current user from an existing session
authRouter.get('/me', (req, res) => {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Session not found',
    })
  }

  const token = authHeader.substring(7)
  const session = getSession(token)

  if (!session) {
    return res.status(401).json({
      error: 'Session expired or invalid',
    })
  }

  const user = db.select().from(users).where(eq(users.id, session.userId)).get()

  if (!user) {
    return res.status(401).json({
      error: 'User not found',
    })
  }

  return res.status(200).json({
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      createdAt: user.createdAt,
    },
  })
})
