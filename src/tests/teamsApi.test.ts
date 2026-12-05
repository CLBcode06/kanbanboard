import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api.ts'
import { sessionToken } from '../stores/auth'

// Same approach as api.test.ts: replace fetch with a fake and check what api.ts sends.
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

/**
 * Checks the last request identified the user by their session token only.
 * request() builds a Headers object, so read it through Headers rather than comparing objects.
 */
function expectSessionHeaders() {
  const headers = new Headers(lastCall().options.headers)
  expect(headers.get('Authorization')).toBe(`Bearer ${TOKEN}`)
  expect(headers.get('Content-Type')).toBe('application/json')
  expect(headers.get('x-user-id')).toBeNull() // the old temporary header is gone
}

const TEAM_ID = '22222222-2222-2222-2222-222222222222'

describe('team requests', () => {
  it('getTeams: GET /api/teams with the session token', async () => {
    const teams = [{ id: TEAM_ID, title: 'Core', role: 'admin' }]
    respond(200, teams)

    const result = await api.getTeams()

    expect(result).toEqual(teams)
    expect(lastCall().url).toBe('/api/teams')
    expect(lastCall().options.method).toBeUndefined() // plain GET
    expectSessionHeaders()
  })

  it('createTeam: POST /api/teams with the title and description', async () => {
    respond(201, { id: TEAM_ID, title: 'Core', description: 'The core team' })

    const result = await api.createTeam({ title: 'Core', description: 'The core team' })

    expect(result).toMatchObject({ id: TEAM_ID }) // the page uses this id to open the new team
    expect(lastCall().url).toBe('/api/teams')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      title: 'Core',
      description: 'The core team',
    })
    // No owner id is sent: the server makes the logged-in user the owner.
    expectSessionHeaders()
  })

  it('getTeam: GET /api/teams/:teamId with the session token', async () => {
    respond(200, { id: TEAM_ID, title: 'Core', members: [] })

    await api.getTeam(TEAM_ID)

    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}`)
    expect(lastCall().options.method).toBeUndefined()
    expectSessionHeaders()
  })

  it('updateTeam: PATCH /api/teams/:teamId with only the changed fields', async () => {
    respond(200, { id: TEAM_ID, title: 'Renamed' })

    await api.updateTeam(TEAM_ID, { title: 'Renamed' })

    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}`)
    expect(lastCall().options.method).toBe('PATCH')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ title: 'Renamed' })
    expectSessionHeaders()
  })

  it('addTeamMember: POST /api/teams/:teamId/members with the user and role', async () => {
    const newUserId = '33333333-3333-3333-3333-333333333333'
    respond(201, { teamId: TEAM_ID, userId: newUserId, role: 'developer' })

    await api.addTeamMember(TEAM_ID, { userId: newUserId, role: 'developer' })

    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/members`)
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      userId: newUserId,
      role: 'developer',
    })
    expectSessionHeaders()
  })

  it('removeTeamMember: DELETE /api/teams/:teamId/members/:memberId', async () => {
    const memberId = '44444444-4444-4444-4444-444444444444'
    respond(204)

    const result = await api.removeTeamMember(TEAM_ID, memberId)

    expect(result).toBeUndefined() // 204 has no body
    // Only the member being removed is in the URL; the remover comes from the session.
    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/members/${memberId}`)
    expect(lastCall().options.method).toBe('DELETE')
    expectSessionHeaders()
  })

  it('findTeamCandidate: GET /api/teams/:teamId/candidates with the email encoded', async () => {
    const person = {
      userId: '55555555-5555-5555-5555-555555555555',
      firstName: 'Ann',
      lastName: 'Work',
      email: 'ann+work@test.com',
    }
    respond(200, person)

    const result = await api.findTeamCandidate(TEAM_ID, 'ann+work@test.com')

    expect(result).toEqual(person)
    // "+" must be sent as %2B, or the server would read it as a space.
    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/candidates?email=ann%2Bwork%40test.com`)
    expect(lastCall().options.method).toBeUndefined() // plain GET
    expectSessionHeaders()
  })

  it('transferOwnership: PATCH /api/teams/:teamId/owner with the new owner in the body', async () => {
    const newOwnerId = '66666666-6666-6666-6666-666666666666'
    respond(200, { id: TEAM_ID, ownerId: newOwnerId, members: [] })

    const result = await api.transferOwnership(TEAM_ID, newOwnerId)

    expect(result).toMatchObject({ ownerId: newOwnerId })
    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/owner`)
    expect(lastCall().options.method).toBe('PATCH')
    // The body is the person taking over; the current owner comes from the session.
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ userId: newOwnerId })
    expectSessionHeaders()
  })

  it('sends no Authorization header when logged out', async () => {
    sessionToken.value = null
    respond(401, { error: 'You must be logged in' })

    await expect(api.getTeams()).rejects.toThrow('You must be logged in')
    expect(new Headers(lastCall().options.headers).get('Authorization')).toBeNull()
  })

  it("throws the server's error message, e.g. when not a member", async () => {
    respond(403, { error: 'You are not a member of this team' })

    await expect(api.getTeam(TEAM_ID)).rejects.toThrow('You are not a member of this team')
  })
})
