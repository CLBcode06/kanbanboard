import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api.ts'
import { sessionToken } from '../stores/auth.ts'

// Same approach as api.test.ts: replace fetch with a fake and check what api.ts sends.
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

describe('project requests', () => {
  it('listProjects: GET /api/projects', async () => {
    respond(200, [])

    await api.listProjects()

    expect(lastCall().url).toBe('/api/projects')
    expect(lastCall().options.method).toBeUndefined() // plain GET
  })

  it('createProject: POST /api/projects with the name only (no ownerId)', async () => {
    respond(201, { id: 'p1', name: 'New' })

    await api.createProject({ name: 'New' })

    expect(lastCall().url).toBe('/api/projects')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ name: 'New' })
  })

  it('renameProject: PATCH /api/projects/:id', async () => {
    respond(200, { id: 'p1', name: 'Renamed' })

    await api.renameProject('p1', { name: 'Renamed' })

    expect(lastCall().url).toBe('/api/projects/p1')
    expect(lastCall().options.method).toBe('PATCH')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ name: 'Renamed' })
  })

  it('deleteProject: DELETE /api/projects/:id', async () => {
    respond(204)

    await expect(api.deleteProject('p1')).resolves.toBeUndefined()

    expect(lastCall().url).toBe('/api/projects/p1')
    expect(lastCall().options.method).toBe('DELETE')
  })

  it('attaches the stored session token as a Bearer header', async () => {
    sessionToken.value = 'secret-token'
    respond(200, [])

    await api.listProjects()

    const headers = lastCall().options.headers as Headers
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(headers.get('Authorization')).toBe('Bearer secret-token')
  })

  it('does not send an Authorization header without a session', async () => {
    respond(200, [])

    await api.listProjects()

    const headers = lastCall().options.headers as Headers
    expect(headers.get('Authorization')).toBeNull()
  })

  it("throws the server's error message when listing fails", async () => {
    respond(401, { error: 'Invalid or expired session' })

    await expect(api.listProjects()).rejects.toThrow('Invalid or expired session')
  })
})
