import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api.ts'
import { sessionToken } from '../stores/auth.ts'

// Same approach as projectsApi.test.ts: replace fetch with a fake and check what api.ts sends.
const fetchMock = vi.fn()

function respond(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  )
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  sessionToken.value = null
})
afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  sessionToken.value = null
})

/** The (url, options) the last fetch() call was made with */
function lastCall() {
  const [url, options] = fetchMock.mock.calls.at(-1)!
  return { url: url as string, options: options as RequestInit }
}

/** request() builds a Headers object, so read it through Headers rather than comparing objects. */
function expectHeaders(token?: string) {
  const headers = new Headers(lastCall().options.headers)
  expect(headers.get('Content-Type')).toBe('application/json')
  expect(headers.get('Authorization')).toBe(token ? `Bearer ${token}` : null)
}

const adaUser = {
  id: 'user-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  createdAt: '2026-11-01 10:00:00',
}

describe('authentication requests', () => {
  it('login: POST /api/auth/login with the credentials', async () => {
    respond(200, { token: 'token-123', user: adaUser })

    const result = await api.login({ email: 'ada@example.com', password: 'pw-ada' })

    expect(result).toEqual({ token: 'token-123', user: adaUser })
    expect(lastCall().url).toBe('/api/auth/login')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      email: 'ada@example.com',
      password: 'pw-ada',
    })
  })

  it('logout: POST /api/auth/logout resolves undefined on 204', async () => {
    respond(204)

    await expect(api.logout()).resolves.toBeUndefined()

    expect(lastCall().url).toBe('/api/auth/logout')
    expect(lastCall().options.method).toBe('POST')
  })

  it('logout: sends the stored session token as a Bearer header', async () => {
    sessionToken.value = 'secret-token'
    respond(204)

    await api.logout()

    expectHeaders('secret-token')
  })

  it('logout: sends no Authorization header without a session', async () => {
    respond(204)

    await api.logout()

    expectHeaders(undefined)
  })

  it('getCurrentUser: GET /api/auth/me', async () => {
    respond(200, { user: adaUser })

    const result = await api.getCurrentUser()

    expect(result.user).toEqual(adaUser)
    expect(lastCall().url).toBe('/api/auth/me')
    expect(lastCall().options.method).toBeUndefined() // plain GET
  })

  it('getCurrentUser: includes the session token when available', async () => {
    sessionToken.value = 'secret-token'
    respond(200, { user: adaUser })

    await api.getCurrentUser()

    expectHeaders('secret-token')
  })
})

describe('request error handling', () => {
  it('throws the server-provided error message on non-ok responses', async () => {
    respond(401, { error: 'Invalid or expired session' })

    await expect(api.getCurrentUser()).rejects.toThrow('Invalid or expired session')
  })

  it('falls back to a generic message when the error body is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Internal Server Error', { status: 500 }))

    await expect(api.getCurrentUser()).rejects.toThrow('Request failed (500)')
  })

  it('falls back to a generic message when the error body has no message', async () => {
    respond(403, {})

    await expect(api.getCurrentUser()).rejects.toThrow('Request failed (403)')
  })
})
