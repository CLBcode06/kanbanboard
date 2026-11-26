// Client-side integration point for the team's real authentication system.
//
// The backend session system (server/middleware/requireAuth.ts plus
// server/utils/session.ts) identifies the signed-in user through an HttpOnly
// `session` cookie set by POST /api/auth/login. This module resolves that
// user for the Projects page: it asks the API (GET /api/auth/me), which
// validates the cookie against the database server-side and returns the
// authenticated user's id.
//
// Returns null when there is no valid session (never signed in, logged out,
// or the session expired), so pages show their sign-in state instead of
// exposing or creating data with a made-up owner.
import { api } from './api'

export async function getCurrentUserId(): Promise<string | null> {
  try {
    const { userId } = await api.getCurrentUser()
    return userId
  } catch {
    // Not authenticated, the session expired, or the API is unreachable:
    // treat it as signed out rather than failing the page.
    return null
  }
}
