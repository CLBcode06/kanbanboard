// Integration point for authentication.
//
// The session/login system is not implemented yet, so there is no signed-in
// user and this returns null. When authentication lands, replace the body
// with the real session lookup and return the authenticated user's id.
//
// TEMPORARY development-only adapter (CM6311 Issue #9, FR1/DR9): while the
// real system is being built, local development can opt in to a dedicated
// development user so the Projects page can be exercised in the browser.
// This block is compiled out of production builds (import.meta.env.DEV is
// replaced with `false`) and the endpoint it calls exists only when the API
// server was started with DEV_USER_ENABLED=1 (see server/routes/devAuth.ts
// and docs/ISSUE9_DEV_USER_REPORT.md). Delete this block together with
// server/routes/devAuth.ts once the session system lands.
export async function getCurrentUserId(): Promise<string | null> {
  if (import.meta.env.DEV && import.meta.env.VITE_DEV_USER === '1') {
    try {
      const res = await fetch('/api/dev-auth/user')
      if (!res.ok) return null
      const data: unknown = await res.json()
      if (
        typeof data === 'object' &&
        data !== null &&
        'userId' in data &&
        typeof data.userId === 'string'
      ) {
        return data.userId
      }
      return null
    } catch {
      // The endpoint is unavailable (e.g. the flag is off on the API side):
      // stay in the signed-out state instead of failing the page.
      return null
    }
  }

  // Real session lookup goes here once authentication is implemented.
  return null
}
