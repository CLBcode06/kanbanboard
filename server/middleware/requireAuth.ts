
import type {
    Request,
    Response,
    NextFunction,
} from 'express'

import { db } from '../db/index.ts'
import { getSession } from '../utils/session.ts'

// Name of the browser cookie containing the session token.
export const SESSION_COOKIE_NAME = 'session'

// Extend Express Request to include the authenticated user's ID.
declare global {
    namespace Express {
        interface Request {
            userId?: string
        }
    }
}

/**
 * Require a valid authenticated session.
 *
 * Reads the session token from the browser cookie,
 * checks it against the database and attaches the
 * authenticated user's ID to the request.
 */
export function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const token = req.cookies?.[SESSION_COOKIE_NAME]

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
