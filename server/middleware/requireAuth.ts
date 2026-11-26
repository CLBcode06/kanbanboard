import type { Request, Response, NextFunction } from 'express'

import { db } from '../db/index.ts'
import { getSession } from '../utils/session.ts'

// Name of the browser cookie containing the session token.
export const SESSION_COOKIE_NAME = 'session'

// Extend Express Request to include the authenticated user's ID.
declare module 'express-serve-static-core' {
  interface Request {
    userId?: string
  }
}

/**
 * Read a cookie by name. When cookie-parser middleware has populated
 * req.cookies, read from it; otherwise parse the Cookie header directly.
 */
export function readCookie(req: Request, name: string): string | undefined {
  const cookies = (req as Request & { cookies?: Record<string, unknown> }).cookies
  if (cookies) {
    const value = cookies[name]
    if (typeof value === 'string') return value
    return undefined
  }

  const header = req.headers.cookie
  if (!header) return undefined

  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return rest.join('=')
  }
  return undefined
}

/**
 * Require a valid authenticated session.
 *
 * Reads the session token from the browser cookie,
 * checks it against the database and attaches the
 * authenticated user's ID to the request.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = readCookie(req, SESSION_COOKIE_NAME)

  // No session cookie was provided.
  if (typeof token !== 'string') {
    res.status(401).json({
      error: 'Authentication required',
    })
    return
  }

  // Validate the session against the database.
  const session = getSession(db, token)

  // Invalid, expired or revoked session.
  if (!session) {
    res.status(401).json({
      error: 'Invalid or expired session',
    })
    return
  }

  // Make the authenticated user's ID available to routes.
  req.userId = session.userId

  next()
}
