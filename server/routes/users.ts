import { Router } from 'express'
import { eq } from 'drizzle-orm'

import { db } from '../db/index.ts'
import { users } from '../db/schema/index.ts'

import { hashPassword, verifyPassword } from '../utils/password.ts'

import { createSession, revokeSession } from '../utils/session.ts'

import { SESSION_COOKIE_NAME } from '../middleware/requireAuth.ts'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.ts'

type RegistrationData = {
  firstName: string
  lastName: string
  email: string
  password: string
}

type ValidationResult<T> = { success: true; data: T } | { success: false; error: string }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const usersRouter = Router()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validateRegistrationFields(
  body: Record<string, unknown>,
): ValidationResult<RegistrationData> {
  const { firstName, lastName, email, password } = body

  if (
    typeof firstName !== 'string' ||
    typeof lastName !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return {
      success: false,
      error: 'First name, last name, email and password are required',
    }
  }

  return {
    success: true,
    data: {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      password,
    },
  }
}

function validateRegistrationValues(data: RegistrationData): ValidationResult<RegistrationData> {
  const { firstName, lastName, email, password } = data

  if (!firstName || !lastName || !email || !password) {
    return { success: false, error: 'All registration fields are required' }
  }

  if (
    firstName.length > 100 ||
    lastName.length > 100 ||
    email.length > 254 ||
    password.length > 1024
  ) {
    return {
      success: false,
      error: 'One or more fields exceed the permitted length',
    }
  }

  if (!emailPattern.test(email)) {
    return { success: false, error: 'Please enter a valid email address' }
  }

  if (password.length < 8) {
    return {
      success: false,
      error: 'Password must be at least 8 characters long',
    }
  }

  return { success: true, data }
}

function validateRegistration(body: unknown): ValidationResult<RegistrationData> {
  if (!isRecord(body)) {
    return { success: false, error: 'Invalid request body' }
  }

  const fields = validateRegistrationFields(body)

  if (!fields.success) {
    return fields
  }

  return validateRegistrationValues(fields.data)
}

function validateLogin(body: unknown): ValidationResult<{ email: string; password: string }> {
  if (!isRecord(body)) {
    return { success: false, error: 'Invalid request body' }
  }

  const { email, password } = body

  if (typeof email !== 'string' || typeof password !== 'string') {
    return { success: false, error: 'Email and password are required' }
  }

  const cleanEmail = email.trim().toLowerCase()

  if (!cleanEmail || !password || cleanEmail.length > 254 || password.length > 1024) {
    return { success: false, error: 'Email and password are required' }
  }

  if (!emailPattern.test(cleanEmail)) {
    return { success: false, error: 'Please enter a valid email address' }
  }

  return {
    success: true,
    data: { email: cleanEmail, password },
  }
}

function isDuplicateEmailError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE'
}

// ========================================
// SESSION COOKIE CONFIGURATION
// ========================================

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

usersRouter.get('/', (_req, res) => {
  return res.status(403).json({
    error: 'Access to the user list is not permitted',
  })
})

// ========================================
// POST /api/users
// ========================================

usersRouter.post('/', requireTrustedOrigin, async (req, res) => {
  const validation = validateRegistration(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: validation.error,
    })
  }

  const { firstName, lastName, email, password } = validation.data

  try {
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email),
    })

    if (existingUser) {
      return res.status(409).json({
        error: 'That email is already in use',
      })
    }

    const hashedPassword = await hashPassword(password)

    const [user] = await db
      .insert(users)
      .values({
        firstName,
        lastName,
        email,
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
    if (isDuplicateEmailError(error)) {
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

usersRouter.post('/login', requireTrustedOrigin, async (req, res) => {
  const validation = validateLogin(req.body)

  if (!validation.success) {
    return res.status(400).json({
      error: validation.error,
    })
  }

  const { email, password } = validation.data

  const user = await db.query.users.findFirst({
    where: eq(users.email, email),
  })

  // Keep the response identical for unknown emails and incorrect passwords.
  if (!user || !(await verifyPassword(password, user.password))) {
    return res.status(401).json({
      error: 'Invalid email or password',
    })
  }

  const session = createSession(db, user.id)

  res.cookie(SESSION_COOKIE_NAME, session.token, {
    ...getSessionCookieOptions(),
    expires: new Date(session.expiresAt),
  })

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

usersRouter.post('/logout', requireTrustedOrigin, (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE_NAME]

  if (typeof token === 'string') {
    revokeSession(db, token)
  }

  res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions())

  return res.status(200).json({
    message: 'Logout successful',
  })
})

// ========================================
// DELETE /api/users/:id
// ========================================

usersRouter.delete('/:id', requireTrustedOrigin, (_req, res) => {
  return res.status(403).json({
    error: 'Account deletion is unavailable until authentication is implemented',
  })
})
