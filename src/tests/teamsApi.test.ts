import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api.ts'

// Same approach as api.test.ts: replace fetch with a fake and check what api.ts sends.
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

const USER_ID = '11111111-1111-1111-1111-111111111111'
const TEAM_ID = '22222222-2222-2222-2222-222222222222'

// Content-Type must survive: passing `headers` replaces request()'s default,
// and without it the server would not read PATCH/POST bodies as JSON.
const EXPECTED_HEADERS = { 'Content-Type': 'application/json', 'x-user-id': USER_ID }

describe('team requests', () => {
  it('getTeams: GET /api/teams as the given user', async () => {
    const teams = [{ id: TEAM_ID, title: 'Core', role: 'admin' }]
    respond(200, teams)

    const result = await api.getTeams(USER_ID)

    expect(result).toEqual(teams)
    expect(lastCall().url).toBe('/api/teams')
    expect(lastCall().options.method).toBeUndefined() // plain GET
    expect(lastCall().options.headers).toEqual(EXPECTED_HEADERS)
  })

  it('getTeam: GET /api/teams/:teamId as the given user', async () => {
    respond(200, { id: TEAM_ID, title: 'Core', members: [] })

    await api.getTeam(TEAM_ID, USER_ID)

    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}`)
    expect(lastCall().options.method).toBeUndefined()
    expect(lastCall().options.headers).toEqual(EXPECTED_HEADERS)
  })

  it('updateTeam: PATCH /api/teams/:teamId with only the changed fields', async () => {
    respond(200, { id: TEAM_ID, title: 'Renamed' })

    await api.updateTeam(TEAM_ID, USER_ID, { title: 'Renamed' })

    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}`)
    expect(lastCall().options.method).toBe('PATCH')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ title: 'Renamed' })
    expect(lastCall().options.headers).toEqual(EXPECTED_HEADERS)
  })

  it('addTeamMember: POST /api/teams/:teamId/members with the user and role', async () => {
    const newUserId = '33333333-3333-3333-3333-333333333333'
    respond(201, { teamId: TEAM_ID, userId: newUserId, role: 'developer' })

    await api.addTeamMember(TEAM_ID, USER_ID, { userId: newUserId, role: 'developer' })

    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/members`)
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      userId: newUserId,
      role: 'developer',
    })
    expect(lastCall().options.headers).toEqual(EXPECTED_HEADERS)
  })

  it('removeTeamMember: DELETE /api/teams/:teamId/members/:memberId, acting as the given user', async () => {
    const memberId = '44444444-4444-4444-4444-444444444444'
    respond(204)

    const result = await api.removeTeamMember(TEAM_ID, USER_ID, memberId)

    expect(result).toBeUndefined() // 204 has no body
    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/members/${memberId}`)
    expect(lastCall().options.method).toBe('DELETE')
    // The header is the person doing the removing, not the member being removed.
    expect(lastCall().options.headers).toEqual(EXPECTED_HEADERS)
  })

  it('findTeamCandidate: GET /api/teams/:teamId/candidates with the email encoded', async () => {
    const person = {
      userId: '55555555-5555-5555-5555-555555555555',
      firstName: 'Ann',
      lastName: 'Work',
      email: 'ann+work@test.com',
    }
    respond(200, person)

    const result = await api.findTeamCandidate(TEAM_ID, USER_ID, 'ann+work@test.com')

    expect(result).toEqual(person)
    // "+" must be sent as %2B, or the server would read it as a space.
    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/candidates?email=ann%2Bwork%40test.com`)
    expect(lastCall().options.method).toBeUndefined() // plain GET
    expect(lastCall().options.headers).toEqual(EXPECTED_HEADERS)
  })

  it('transferOwnership: PATCH /api/teams/:teamId/owner with the new owner in the body', async () => {
    const newOwnerId = '66666666-6666-6666-6666-666666666666'
    respond(200, { id: TEAM_ID, ownerId: newOwnerId, members: [] })

    const result = await api.transferOwnership(TEAM_ID, USER_ID, newOwnerId)

    expect(result).toMatchObject({ ownerId: newOwnerId })
    expect(lastCall().url).toBe(`/api/teams/${TEAM_ID}/owner`)
    expect(lastCall().options.method).toBe('PATCH')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ userId: newOwnerId })
    // The header is the current owner; the body is the person taking over.
    expect(lastCall().options.headers).toEqual(EXPECTED_HEADERS)
  })

  it("throws the server's error message, e.g. when not a member", async () => {
    respond(403, { error: 'You are not a member of this team' })

    await expect(api.getTeam(TEAM_ID, USER_ID)).rejects.toThrow('You are not a member of this team')
  })
})
