import { Router } from 'express'
import type { NextFunction, Request, Response } from 'express'
import { eq } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { db } from '../db/index.ts'
import { users } from '../db/schema/index.ts'

// ---------------------------------------------------------------------------
// TEMPORARY development-only user adapter — CM6311 Issue #9 (FR1, DR9).
//
// The real session/login system is not implemented yet, so local development
// cannot identify a signed-in user and the Projects page is stuck on its
// "Sign in required" state. This adapter provides ONE dedicated development
// user, strictly for local testing:
//
//   * enabled ONLY when the server runs outside production
//     (NODE_ENV !== "production") AND the operator explicitly opts in with
//     DEV_USER_ENABLED=1;
//   * reachable ONLY from the loopback interface (requests proxied by the
//     local Vite dev server count as loopback);
//   * accepts ONLY requests whose Host header names localhost, 127.0.0.1
//     or [::1];
//   * accepts NO client input — the user ID always comes from the server-side
//     database, never from the request;
//   * grants NO privileges — the user is an ordinary row in the existing
//     `users` table with a random, unused password.
//
// Delete this file (plus its mount in routes/index.ts, the development block
// in src/auth.ts and the database switch in db/index.ts) once the real
// session system lands. See docs/ISSUE9_DEV_USER_REPORT.md.
// ---------------------------------------------------------------------------

// Email that identifies the development user. This is not a credential: the
// account has no privileges and its password is a random value that is never
// used to sign in.
export const DEV_USER_EMAIL = 'development.user@cm6311.local'

/** True only when the development-user mechanism is explicitly enabled. */
export function isDevUserEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.DEV_USER_ENABLED === '1'
}

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', 'localhost'])

/** True when the TCP connection comes from this machine. */
export function isLoopbackRequest(req: Request): boolean {
  // ::ffff:127.0.0.1 is the IPv4-mapped form of the loopback address.
  const address = (req.socket?.remoteAddress ?? '').replace(/^::ffff:/, '')
  return LOOPBACK_ADDRESSES.has(address)
}

// localhost / 127.0.0.1 / [::1], with or without a port.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i

/** True when the request's Host header names the local machine only. */
export function isLocalHostHeader(req: Request): boolean {
  const host = req.headers.host
  return typeof host === 'string' && LOCAL_HOST.test(host.trim())
}

/**
 * Guard for every route in this adapter. While disabled the routes behave as
 * if they did not exist (404); while enabled they additionally require a
 * loopback connection and a local Host header (403 otherwise).
 */
export function devAuthOnly(req: Request, res: Response, next: NextFunction): void {
  if (!isDevUserEnabled()) {
    res.status(404).json({ error: 'Not found' })
    return
  }
  if (!isLoopbackRequest(req)) {
    res.status(403).json({ error: 'Loopback access only' })
    return
  }
  if (!isLocalHostHeader(req)) {
    res.status(403).json({ error: 'Local host access only' })
    return
  }
  next()
}

/**
 * Find the dedicated development user, creating the row on first use. The
 * password is a fresh random value per database: it is not a usable
 * credential and the account grants no privileges.
 */
function getOrCreateDevUser() {
  const existing = db.select().from(users).where(eq(users.email, DEV_USER_EMAIL)).get()
  if (existing) return existing

  db.insert(users)
    .values({
      firstName: 'Development',
      lastName: 'User',
      email: DEV_USER_EMAIL,
      password: randomUUID(),
    })
    .onConflictDoNothing()
    .run()

  const created = db.select().from(users).where(eq(users.email, DEV_USER_EMAIL)).get()
  if (!created) {
    throw new Error('The development user could not be created')
  }
  return created
}

export const devAuthRouter = Router()

devAuthRouter.use(devAuthOnly)

// GET /api/dev-auth/user — resolve the single development user. No request
// input is accepted; the response is always the server-side development user.
devAuthRouter.get('/user', (_req, res) => {
  res.json({ userId: getOrCreateDevUser().id })
})
