import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api.ts'
import { sessionToken } from '../stores/auth.ts'

// Replace the browser's fetch with a fake so we can see exactly what api.ts sends
const fetchMock = vi.fn()

function respond(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  )
}

beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

/** The (url, options) the last fetch() call was made with */
function lastCall() {
  const [url, options] = fetchMock.mock.calls.at(-1)!
  return { url: url as string, options: options as RequestInit }
}

describe('requests', () => {
  it('getUsers: GET /api/users, sends JSON header', async () => {
    respond(200, [{ id: 1, name: 'Ada', posts: [] }])

    const users = await api.getUsers()

    expect(users).toEqual([{ id: 1, name: 'Ada', posts: [] }])
    expect(lastCall().url).toBe('/api/users')
    expect(lastCall().options.method).toBeUndefined() // plain GET
    expect(lastCall().options.headers).toEqual({ 'Content-Type': 'application/json' })
  })

  it('createUser: POST /api/users with name and email', async () => {
    respond(201, { id: 1, name: 'Ada', email: 'ada@example.com' })

    await api.createUser({ name: 'Ada', email: 'ada@example.com' })

    expect(lastCall().url).toBe('/api/users')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      name: 'Ada',
      email: 'ada@example.com',
    })
  })

  it('deleteUser: DELETE /api/users/:id', async () => {
    respond(204)

    await api.deleteUser(7)

    expect(lastCall().url).toBe('/api/users/7')
    expect(lastCall().options.method).toBe('DELETE')
  })

  it('createPost: POST /api/posts with title, body and authorId', async () => {
    respond(201, { id: 1 })

    await api.createPost({ title: 'Hi', body: 'Text', authorId: 3 })

    expect(lastCall().url).toBe('/api/posts')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      title: 'Hi',
      body: 'Text',
      authorId: 3,
    })
  })

  it('setPublished: PATCH /api/posts/:id with the new value', async () => {
    respond(200, { id: 5, published: true })

    const post = await api.setPublished(5, true)

    expect(post).toEqual({ id: 5, published: true })
    expect(lastCall().url).toBe('/api/posts/5')
    expect(lastCall().options.method).toBe('PATCH')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ published: true })
  })

  it('deletePost: DELETE /api/posts/:id', async () => {
    respond(204)

    await api.deletePost(9)

    expect(lastCall().url).toBe('/api/posts/9')
    expect(lastCall().options.method).toBe('DELETE')
  })

  it('logout: POST /api/auth/logout with the session token', async () => {
    sessionToken.value = 'token-abc'
    respond(204)

    await api.logout()

    expect(lastCall().url).toBe('/api/auth/logout')
    expect(lastCall().options.method).toBe('POST')
    expect(lastCall().options.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer token-abc',
    })

    sessionToken.value = null
  })
})

describe('responses', () => {
  it('returns undefined for a 204 (no content)', async () => {
    respond(204)
    await expect(api.deleteUser(1)).resolves.toBeUndefined()
  })

  it("throws the server's error message when the API returns one", async () => {
    respond(409, { error: 'That email is already in use' })

    await expect(api.createUser({ name: 'Ada', email: 'a@b.c' })).rejects.toThrow(
      'That email is already in use',
    )
  })

  it('falls back to "Request failed (status)" when the error has no message', async () => {
    respond(500, {})
    await expect(api.getUsers()).rejects.toThrow('Request failed (500)')
  })

  it('falls back to "Request failed (status)" when the error body is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }))
    await expect(api.getUsers()).rejects.toThrow('Request failed (502)')
  })

  it('lets network errors through', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(api.getUsers()).rejects.toThrow('Failed to fetch')
  })
})
