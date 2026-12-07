import type { Request, Response, NextFunction } from 'express'

import { getSession } from '../utils/session.ts'

// Name of the browser cookie containing the session token.
export const SESSION_COOKIE_NAME = 'session'

// Extend Express Request to include the authenticated user's ID.
declare module 'express-serve-static-core' {
  interface Request {
    userId?: string
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[SESSION_COOKIE_NAME]

  // No session cookie was provided, or it is empty/not a string.
  if (typeof token !== 'string' || token.length === 0) {
    res.status(401).json({
      error: 'Authentication required',
    })
    return
  }

  // Validate the session against the database.
  const session = getSession(token)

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
