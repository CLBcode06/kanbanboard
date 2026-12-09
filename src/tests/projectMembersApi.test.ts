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

const TOKEN = 'test-session-token'

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  sessionToken.value = TOKEN // as if logged in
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

function expectSessionHeaders() {
  const headers = new Headers(lastCall().options.headers)
  expect(headers.get('Authorization')).toBe(`Bearer ${TOKEN}`)
  expect(headers.get('Content-Type')).toBe('application/json')
}

const PROJECT_ID = '11111111-1111-1111-1111-111111111111'
const TEAM_ID = '22222222-2222-2222-2222-222222222222'
const USER_ID = '33333333-3333-3333-3333-333333333333'

describe('project membership requests', () => {
  it('getProjectMembers: GET /api/projects/:id/members', async () => {
    respond(200, [{ userId: USER_ID, firstName: 'Ada', lastName: 'Lovelace', role: 'developer' }])

    const result = await api.getProjectMembers(PROJECT_ID)

    expect(result).toHaveLength(1)
    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/members`)
    expect(lastCall().options.method).toBeUndefined() // plain GET
    expectSessionHeaders()
  })

  it('getProjectTeams: GET /api/projects/:id/teams', async () => {
    respond(200, [{ id: TEAM_ID, title: 'Core' }])

    await api.getProjectTeams(PROJECT_ID)

    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/teams`)
    expectSessionHeaders()
  })

  it('addProjectTeam: POST /api/projects/:id/teams with team and role overrides', async () => {
    respond(201, { added: [] })

    await api.addProjectTeam(PROJECT_ID, {
      teamId: TEAM_ID,
      members: [{ userId: USER_ID, role: 'developer' }],
    })

    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/teams`)
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      teamId: TEAM_ID,
      members: [{ userId: USER_ID, role: 'developer' }],
    })
    expectSessionHeaders()
  })

  it('removeProjectTeam: DELETE /api/projects/:id/teams/:teamId', async () => {
    respond(204)

    await expect(api.removeProjectTeam(PROJECT_ID, TEAM_ID)).resolves.toBeUndefined()

    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/teams/${TEAM_ID}`)
    expect(lastCall().options.method).toBe('DELETE')
    expectSessionHeaders()
  })

  it('findProjectCandidate: GET /api/projects/:id/candidates with the encoded email', async () => {
    respond(200, {
      userId: USER_ID,
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    })

    await api.findProjectCandidate(PROJECT_ID, 'ada@example.com')

    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/candidates?email=ada%40example.com`)
    expectSessionHeaders()
  })

  it('addProjectMember: POST /api/projects/:id/members with userId and role', async () => {
    respond(201, [])

    await api.addProjectMember(PROJECT_ID, { userId: USER_ID, role: 'project_manager' })

    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/members`)
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      userId: USER_ID,
      role: 'project_manager',
    })
    expectSessionHeaders()
  })

  it('updateProjectMember: PATCH /api/projects/:id/members/:userId', async () => {
    respond(200, [])

    await api.updateProjectMember(PROJECT_ID, USER_ID, { role: 'senior_developer' })

    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/members/${USER_ID}`)
    expect(lastCall().options.method).toBe('PATCH')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ role: 'senior_developer' })
    expectSessionHeaders()
  })

  it('removeProjectMember: DELETE /api/projects/:id/members/:userId', async () => {
    respond(204)

    await expect(api.removeProjectMember(PROJECT_ID, USER_ID)).resolves.toBeUndefined()

    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/members/${USER_ID}`)
    expect(lastCall().options.method).toBe('DELETE')
    expectSessionHeaders()
  })

  it('getProjectPermissions: GET /api/projects/:id/permissions', async () => {
    respond(200, { role: 'developer', permissions: ['view_project', 'move_issues'] })

    const result = await api.getProjectPermissions(PROJECT_ID)

    expect(result.role).toBe('developer')
    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/permissions`)
    expectSessionHeaders()
  })
})
