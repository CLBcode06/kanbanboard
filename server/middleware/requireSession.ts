import type { NextFunction, Request, Response } from 'express'

import { getSession } from '../utils/session.ts'

/**
 * Require a valid Bearer session token.
 *
 * Matches the authentication flow used by `GET /api/auth/me`: the token is
 * read from the `Authorization: Bearer <token>` header (NOT from a cookie,
 * because the application does not use cookies), validated against the
 * `sessions` table, and the verified user ID is attached to `req.userId`.
 */
export function requireSession(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required',
    })
    return
  }

  const token = authHeader.slice('Bearer '.length)
  const session = getSession(token)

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
