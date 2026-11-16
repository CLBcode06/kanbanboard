
import { Router } from 'express'
import { eq } from 'drizzle-orm'

import { db } from '../db/index.ts'
import { users } from '../db/schema/index.ts'

import {
  hashPassword,
  verifyPassword,
} from '../utils/password.ts'

import {
  createSession,
  revokeSession,
} from '../utils/session.ts'

import { SESSION_COOKIE_NAME } from '../middleware/requireAuth.ts'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.ts'

export const usersRouter = Router()

// ========================================
// SESSION COOKIE CONFIGURATION
// ========================================

// Shared cookie settings for login and logout.
function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  }
}

// ========================================
// GET /api/users
// ========================================

// Disabled because user information must not be publicly accessible.
usersRouter.get('/', (_req, res) => {
  return res.status(403).json({
    error: 'Access to the user list is not permitted',
  })
})

// ========================================
// POST /api/users
// ========================================

// Public registration endpoint.
usersRouter.post('/', requireTrustedOrigin, async (req, res) => {
  const body: unknown = req.body

  // Ensure the request body is a valid object.
  if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
  ) {
    return res.status(400).json({
      error: 'Invalid request body',
    })
  }

  const {
    firstName,
    lastName,
    email,
    password,
  } = body as Record<string, unknown>

  // Check required field types.
  if (
      typeof firstName !== 'string' ||
      typeof lastName !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
  ) {
    return res.status(400).json({
      error: 'First name, last name, email and password are required',
    })
  }

  // Normalise input.
  const cleanFirstName = firstName.trim()
  const cleanLastName = lastName.trim()
  const cleanEmail = email.trim().toLowerCase()

  // Check empty fields.
  if (
      !cleanFirstName ||
      !cleanLastName ||
      !cleanEmail ||
      !password
  ) {
    return res.status(400).json({
      error: 'All registration fields are required',
    })
  }

  // Check maximum field lengths.
  if (
      cleanFirstName.length > 100 ||
      cleanLastName.length > 100 ||
      cleanEmail.length > 254 ||
      password.length > 1024
  ) {
    return res.status(400).json({
      error: 'One or more fields exceed the permitted length',
    })
  }

  // Validate email.
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!emailPattern.test(cleanEmail)) {
    return res.status(400).json({
      error: 'Please enter a valid email address',
    })
  }

  // Validate password.
  if (password.length < 8) {
    return res.status(400).json({
      error: 'Password must be at least 8 characters long',
    })
  }

  try {
    // Check whether the email already exists.
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, cleanEmail),
    })

    if (existingUser) {
      return res.status(409).json({
        error: 'That email is already in use',
      })
    }

    // Hash password using the shared password utility.
    const hashedPassword = await hashPassword(password)

    // Create the user.
    const [user] = await db
        .insert(users)
        .values({
          firstName: cleanFirstName,
          lastName: cleanLastName,
          email: cleanEmail,
          password: hashedPassword,
        })
        .returning({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          createdAt: users.createdAt,
        })

    return res.status(201).json({
      message: 'Account created successfully',
      user,
    })
  } catch (error) {
    // Handle duplicate email constraint errors.
    if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'SQLITE_CONSTRAINT_UNIQUE'
    ) {
      return res.status(409).json({
        error: 'That email is already in use',
      })
    }

    throw error
  }
})

// ========================================
// POST /api/users/login
// ========================================

// Authenticate a user and create a session.
usersRouter.post('/login', requireTrustedOrigin, async (req, res) => {
  const body: unknown = req.body

  // Ensure the request body is a valid object.
  if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
  ) {
    return res.status(400).json({
      error: 'Invalid request body',
    })
  }

  const {
    email,
    password,
  } = body as Record<string, unknown>

  // Check required field types.
  if (
      typeof email !== 'string' ||
      typeof password !== 'string'
  ) {
    return res.status(400).json({
      error: 'Email and password are required',
    })
  }

  const cleanEmail = email.trim().toLowerCase()

  // Check empty fields and maximum lengths.
  if (
      !cleanEmail ||
      !password ||
      cleanEmail.length > 254 ||
      password.length > 1024
  ) {
    return res.status(400).json({
      error: 'Email and password are required',
    })
  }

  // Validate email format.
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!emailPattern.test(cleanEmail)) {
    return res.status(400).json({
      error: 'Please enter a valid email address',
    })
  }

  // Look up the account using the normalised email.
  const user = await db.query.users.findFirst({
    where: eq(users.email, cleanEmail),
  })

  // Use the same response for an unknown email and
  // an incorrect password to avoid revealing accounts.
  if (!user) {
    return res.status(401).json({
      error: 'Invalid email or password',
    })
  }

  // Verify the submitted password against its stored hash.
  const passwordIsValid = await verifyPassword(
      password,
      user.password,
  )

  if (!passwordIsValid) {
    return res.status(401).json({
      error: 'Invalid email or password',
    })
  }

  // Create a new server-side session.
  const session = createSession(db, user.id)

  // Send the original token to the browser as an
  // HttpOnly cookie. Only its hash is stored in SQLite.
  res.cookie(
      SESSION_COOKIE_NAME,
      session.token,
      {
        ...getSessionCookieOptions(),
        expires: new Date(session.expiresAt),
      },
  )

  // Never return the password or session token in JSON.
  return res.status(200).json({
    message: 'Login successful',
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      createdAt: user.createdAt,
    },
  })
})

// ========================================
// POST /api/users/logout
// ========================================

// Revoke the current session and clear its browser cookie.
usersRouter.post('/logout', requireTrustedOrigin, (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE_NAME]

  // Revoke the session if a valid string token exists.
  // revokeSession also checks the token's format.
  if (typeof token === 'string') {
    revokeSession(db, token)
  }

  // Clear the cookie using the same settings used when
  // it was originally created.
  res.clearCookie(
      SESSION_COOKIE_NAME,
      getSessionCookieOptions(),
  )

  return res.status(200).json({
    message: 'Logout successful',
  })
})

// ========================================
// DELETE /api/users/:id
// ========================================

// Disabled until authentication and ownership checks exist.
usersRouter.delete('/:id', requireTrustedOrigin, (_req, res) => {
  return res.status(403).json({
    error: 'Account deletion is unavailable until authentication is implemented',
  })
})
