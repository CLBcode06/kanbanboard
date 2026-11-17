import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api.ts'

// Replace the browser's fetch with a fake so we can see exactly what api.ts sends.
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

/** The (url, options) the last fetch() call was made with. */
function lastCall() {
  const [url, options] = fetchMock.mock.calls.at(-1)!
  return { url: url as string, options: options as RequestInit }
}

describe('requests', () => {
  it('getUsers: GET /api/users, sends JSON header', async () => {
    respond(200, [{ id: 'user-1', firstName: 'Ada', lastName: 'Lovelace' }])

    const users = await api.getUsers()

    expect(users).toEqual([{ id: 'user-1', firstName: 'Ada', lastName: 'Lovelace' }])
    expect(lastCall().url).toBe('/api/users')
    expect(lastCall().options.method).toBeUndefined()
    expect(lastCall().options.headers).toEqual({ 'Content-Type': 'application/json' })
  })

  it('createUser: POST /api/users with registration details', async () => {
    respond(201, {
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    })

    await api.createUser({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      password: 'password123',
    })

    expect(lastCall().url).toBe('/api/users')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      password: 'password123',
    })
  })

  it('deleteUser: DELETE /api/users/:id', async () => {
    respond(204)

    await api.deleteUser('user-7')

    expect(lastCall().url).toBe('/api/users/user-7')
    expect(lastCall().options.method).toBe('DELETE')
  })

  it('createPost: POST /api/posts with title, body and authorId', async () => {
    respond(201, { id: 1 })

    await api.createPost({ title: 'Hi', body: 'Text', authorId: 'user-3' })

    expect(lastCall().url).toBe('/api/posts')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      title: 'Hi',
      body: 'Text',
      authorId: 'user-3',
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
})

describe('responses', () => {
  it('returns undefined for a 204 (no content)', async () => {
    respond(204)
    await expect(api.deleteUser('user-1')).resolves.toBeUndefined()
  })

  it("throws the server's error message when the API returns one", async () => {
    respond(409, { error: 'That email is already in use' })

    await expect(
      api.createUser({
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'a@b.c',
        password: 'password123',
      }),
    ).rejects.toThrow('That email is already in use')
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
