import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { db } from '../test/testDb.ts'
import { resetTeamsDb } from '../test/teamsDb.ts'
import { startTeamsTestServer } from '../test/teamsTestApp.ts'
import { users } from '../db/schema/users.ts'
import { teams } from '../db/schema/teams.ts'
import { teamMembers, ROLE, type Role } from '../db/schema/teamMembers.ts'

vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startTeamsTestServer>>

beforeAll(async () => {
  api = await startTeamsTestServer()
})
afterAll(() => api.close())
beforeEach(() => {
  resetTeamsDb()
})

async function makeUser(email: string) {
  const [user] = await db
    .insert(users)
    .values({ firstName: 'Test', lastName: 'User', email, password: 'test-password' })
    .returning()
  return user
}

async function seedTeam(ownerId: string, ownerRole: Role = ROLE.ADMIN) {
  const [team] = await db
    .insert(teams)
    .values({ title: 'Team', description: 'A team', ownerId })
    .returning()
  await db.insert(teamMembers).values({ teamId: team.id, userId: ownerId, role: ownerRole })
  return team
}

async function roleOf(teamId: string, userId: string) {
  const [row] = await db
    .select({ role: teamMembers.role })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
  return row?.role
}

describe('POST /api/teams', () => {
  it('creates a team and returns it with 201', async () => {
    const owner = await makeUser('owner@example.com')

    const res = await api.post(
      '/api/teams',
      { title: 'Core', description: 'The core team' },
      owner.id,
    )

    expect(res.status).toBe(201)
    expect(res.json).toMatchObject({
      title: 'Core',
      description: 'The core team',
      ownerId: owner.id,
    })
    expect(res.json.id).toEqual(expect.any(String))
  })

  it('makes the creator an admin member of the new team', async () => {
    const owner = await makeUser('owner@example.com')

    const res = await api.post('/api/teams', { title: 'Core', description: 'Desc' }, owner.id)

    expect(await roleOf(res.json.id, owner.id)).toBe(ROLE.ADMIN)
  })

  it('trims whitespace around the title and description', async () => {
    const owner = await makeUser('owner@example.com')

    const res = await api.post(
      '/api/teams',
      { title: '  Core  ', description: '  Desc  ' },
      owner.id,
    )

    expect(res.json).toMatchObject({ title: 'Core', description: 'Desc' })
  })

  it('ignores an ownerId in the body (the owner is always the acting user)', async () => {
    const owner = await makeUser('owner@example.com')
    const other = await makeUser('other@example.com')

    const res = await api.post(
      '/api/teams',
      { title: 'Core', description: 'Desc', ownerId: other.id },
      owner.id,
    )

    expect(res.json.ownerId).toBe(owner.id)
  })

  it('returns 401 when nobody is logged in, and saves nothing', async () => {
    const res = await api.post('/api/teams', { title: 'Core', description: 'Desc' })

    expect(res.status).toBe(401)
    expect(res.json).toEqual({ error: 'You must be logged in' })
    expect(await db.select().from(teams)).toHaveLength(0)
  })

  it.each([
    ['title is missing', { description: 'Desc' }],
    ['description is missing', { title: 'Core' }],
    ['title is only spaces', { title: '   ', description: 'Desc' }],
    ['title is too long', { title: 'x'.repeat(101), description: 'Desc' }],
    ['body is empty', {}],
  ])('returns 400 when %s', async (_label, body) => {
    const owner = await makeUser('owner@example.com')

    const res = await api.post('/api/teams', body, owner.id)

    expect(res.status).toBe(400)
    expect(res.json.error).toBe('Invalid request')
    expect(await db.select().from(teams)).toHaveLength(0) // nothing was saved
  })
})

describe('POST /api/teams/:teamId/members', () => {
  it('lets an admin add a user, as a developer by default', async () => {
    const admin = await makeUser('admin@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.post(`/api/teams/${team.id}/members`, { userId: newbie.id }, admin.id)

    expect(res.status).toBe(201)
    expect(res.json).toMatchObject({ teamId: team.id, userId: newbie.id, role: ROLE.DEVELOPER })
    expect(await roleOf(team.id, newbie.id)).toBe(ROLE.DEVELOPER)
  })

  it('lets a project manager add a user with a chosen role', async () => {
    const pm = await makeUser('pm@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await seedTeam(pm.id, ROLE.PROJECT_MANAGER)

    const res = await api.post(
      `/api/teams/${team.id}/members`,
      { userId: newbie.id, role: ROLE.SENIOR_DEVELOPER },
      pm.id,
    )

    expect(res.status).toBe(201)
    expect(await roleOf(team.id, newbie.id)).toBe(ROLE.SENIOR_DEVELOPER)
  })

  it('returns 401 when nobody is logged in', async () => {
    const admin = await makeUser('admin@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.post(`/api/teams/${team.id}/members`, { userId: newbie.id })

    expect(res.status).toBe(401)
    expect(await roleOf(team.id, newbie.id)).toBeUndefined()
  })

  it.each([
    ['userId is missing', {}],
    ['userId is not a UUID', { userId: 'banana' }],
    ['role is not a real role', { userId: crypto.randomUUID(), role: 'wizard' }],
  ])('returns 400 when %s', async (_label, body) => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.post(`/api/teams/${team.id}/members`, body, admin.id)

    expect(res.status).toBe(400)
    expect(res.json.error).toBe('Invalid request')
    expect(await db.select().from(teamMembers)).toHaveLength(1) // only the admin
  })

  it('returns 400 when the team id in the URL is not a UUID', async () => {
    const admin = await makeUser('admin@example.com')
    const newbie = await makeUser('new@example.com')

    const res = await api.post('/api/teams/banana/members', { userId: newbie.id }, admin.id)

    expect(res.status).toBe(400)
  })

  // The next ones check that the request FAILED and that the database did not change.
  // They don't check the exact status code, because without error mapping these are all 500s.
  // If you add proper error handling later, tighten them to 403 / 404 / 409.

  it('does not let a developer add someone', async () => {
    const dev = await makeUser('dev@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await seedTeam(dev.id, ROLE.DEVELOPER)

    const res = await api.post(`/api/teams/${team.id}/members`, { userId: newbie.id }, dev.id)

    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(await roleOf(team.id, newbie.id)).toBeUndefined()
  })

  it('does not let a project manager create an admin', async () => {
    const pm = await makeUser('pm@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await seedTeam(pm.id, ROLE.PROJECT_MANAGER)

    const res = await api.post(
      `/api/teams/${team.id}/members`,
      { userId: newbie.id, role: ROLE.ADMIN },
      pm.id,
    )

    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(await roleOf(team.id, newbie.id)).toBeUndefined()
  })

  it('does not let someone outside the team add people to it', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    const team = await seedTeam(owner.id)

    const res = await api.post(
      `/api/teams/${team.id}/members`,
      { userId: outsider.id },
      outsider.id,
    )

    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(await roleOf(team.id, outsider.id)).toBeUndefined()
  })

  it('fails when the user being added does not exist', async () => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.post(
      `/api/teams/${team.id}/members`,
      { userId: crypto.randomUUID() },
      admin.id,
    )

    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(await db.select().from(teamMembers)).toHaveLength(1)
  })

  it('does not change the role of someone who is already a member', async () => {
    const admin = await makeUser('admin@example.com')
    const member = await makeUser('member@example.com')
    const team = await seedTeam(admin.id)
    await db.insert(teamMembers).values({ teamId: team.id, userId: member.id })

    const res = await api.post(
      `/api/teams/${team.id}/members`,
      { userId: member.id, role: ROLE.SENIOR_DEVELOPER },
      admin.id,
    )

    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(await roleOf(team.id, member.id)).toBe(ROLE.DEVELOPER)
  })
})

describe('GET /api/teams', () => {
  it("returns only the teams the user belongs to, with the user's role in each", async () => {
    const me = await makeUser('me@example.com')
    const other = await makeUser('other@example.com')
    const mine = await seedTeam(me.id, ROLE.PROJECT_MANAGER)
    await seedTeam(other.id) // not mine

    const res = await api.get('/api/teams', me.id)

    expect(res.status).toBe(200)
    expect(res.json).toHaveLength(1)
    expect(res.json[0]).toMatchObject({ id: mine.id, role: ROLE.PROJECT_MANAGER })
  })

  it('returns an empty list when the user is in no teams', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.get('/api/teams', me.id)

    expect(res.status).toBe(200)
    expect(res.json).toEqual([])
  })

  it('returns 401 when nobody is logged in', async () => {
    const res = await api.get('/api/teams')

    expect(res.status).toBe(401)
  })
})

describe('GET /api/teams/:teamId', () => {
  it('returns the team and its members to a member, without passwords', async () => {
    const admin = await makeUser('admin@example.com')
    const dev = await makeUser('dev@example.com')
    const team = await seedTeam(admin.id)
    await db.insert(teamMembers).values({ teamId: team.id, userId: dev.id })

    const res = await api.get(`/api/teams/${team.id}`, dev.id)

    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ id: team.id, title: 'Team' })
    expect(res.json.members).toHaveLength(2)
    expect(res.json.members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: admin.id, role: ROLE.ADMIN }),
        expect.objectContaining({ userId: dev.id, role: ROLE.DEVELOPER }),
      ]),
    )
    expect(JSON.stringify(res.json)).not.toContain('test-password')
  })

  it('returns 403 to someone outside the team', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    const team = await seedTeam(owner.id)

    const res = await api.get(`/api/teams/${team.id}`, outsider.id)

    expect(res.status).toBe(403)
    expect(res.json.members).toBeUndefined()
  })

  it('returns 404 when the team does not exist', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.get(`/api/teams/${crypto.randomUUID()}`, me.id)

    expect(res.status).toBe(404)
  })

  it('returns 400 when the team id is not a UUID', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.get('/api/teams/banana', me.id)

    expect(res.status).toBe(400)
  })

  it('returns 401 when nobody is logged in', async () => {
    const owner = await makeUser('owner@example.com')
    const team = await seedTeam(owner.id)

    const res = await api.get(`/api/teams/${team.id}`)

    expect(res.status).toBe(401)
  })
})

describe('PATCH /api/teams/:teamId', () => {
  async function currentTeam(teamId: string) {
    const [row] = await db.select().from(teams).where(eq(teams.id, teamId))
    return row
  }

  it.each([ROLE.ADMIN, ROLE.PROJECT_MANAGER])(
    'lets a %s update the title and description',
    async (role) => {
      const manager = await makeUser('manager@example.com')
      const team = await seedTeam(manager.id, role)

      const res = await api.patch(
        `/api/teams/${team.id}`,
        { title: '  Renamed  ', description: 'New desc' },
        manager.id,
      )

      expect(res.status).toBe(200)
      expect(res.json).toMatchObject({ id: team.id, title: 'Renamed', description: 'New desc' })
      expect(await currentTeam(team.id)).toMatchObject({
        title: 'Renamed',
        description: 'New desc',
      })
    },
  )

  it('updates only the fields that were sent', async () => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.patch(`/api/teams/${team.id}`, { title: 'Renamed' }, admin.id)

    expect(res.status).toBe(200)
    expect(await currentTeam(team.id)).toMatchObject({ title: 'Renamed', description: 'A team' })
  })

  it('ignores fields that cannot be edited, such as ownerId', async () => {
    const admin = await makeUser('admin@example.com')
    const other = await makeUser('other@example.com')
    const team = await seedTeam(admin.id)

    await api.patch(`/api/teams/${team.id}`, { title: 'Renamed', ownerId: other.id }, admin.id)

    expect((await currentTeam(team.id)).ownerId).toBe(admin.id)
  })

  it.each([ROLE.DEVELOPER, ROLE.SENIOR_DEVELOPER])('returns 403 to a %s', async (role) => {
    const member = await makeUser('member@example.com')
    const team = await seedTeam(member.id, role)

    const res = await api.patch(`/api/teams/${team.id}`, { title: 'Renamed' }, member.id)

    expect(res.status).toBe(403)
    expect((await currentTeam(team.id)).title).toBe('Team')
  })

  it('returns 403 to someone outside the team', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    const team = await seedTeam(owner.id)

    const res = await api.patch(`/api/teams/${team.id}`, { title: 'Renamed' }, outsider.id)

    expect(res.status).toBe(403)
    expect((await currentTeam(team.id)).title).toBe('Team')
  })

  it('returns 404 when the team does not exist', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.patch(`/api/teams/${crypto.randomUUID()}`, { title: 'Renamed' }, me.id)

    expect(res.status).toBe(404)
  })

  it.each([
    ['body is empty', {}],
    ['title is only spaces', { title: '   ' }],
    ['title is too long', { title: 'x'.repeat(101) }],
    ['description is too long', { description: 'x'.repeat(501) }],
  ])('returns 400 when %s', async (_label, body) => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.patch(`/api/teams/${team.id}`, body, admin.id)

    expect(res.status).toBe(400)
    expect(res.json.error).toBe('Invalid request')
    expect(await currentTeam(team.id)).toMatchObject({ title: 'Team', description: 'A team' })
  })

  it('returns 401 when nobody is logged in', async () => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.patch(`/api/teams/${team.id}`, { title: 'Renamed' })

    expect(res.status).toBe(401)
    expect((await currentTeam(team.id)).title).toBe('Team')
  })
})

describe('DELETE /api/teams/:teamId/members/:userId', () => {
  // A team owned by `owner` (an admin), plus one extra member with the given role.
  async function teamWithMember(role: Role) {
    const owner = await makeUser('owner@example.com')
    const member = await makeUser('member@example.com')
    const team = await seedTeam(owner.id)
    await db.insert(teamMembers).values({ teamId: team.id, userId: member.id, role })
    return { owner, member, team }
  }

  it('lets an admin remove a developer', async () => {
    const { owner, member, team } = await teamWithMember(ROLE.DEVELOPER)

    const res = await api.delete(`/api/teams/${team.id}/members/${member.id}`, owner.id)

    expect(res.status).toBe(204)
    expect(await roleOf(team.id, member.id)).toBeUndefined()
  })

  it('lets an admin remove another admin who is not the owner', async () => {
    const { owner, member, team } = await teamWithMember(ROLE.ADMIN)

    const res = await api.delete(`/api/teams/${team.id}/members/${member.id}`, owner.id)

    expect(res.status).toBe(204)
    expect(await roleOf(team.id, member.id)).toBeUndefined()
  })

  it.each([ROLE.PROJECT_MANAGER, ROLE.SENIOR_DEVELOPER, ROLE.DEVELOPER])(
    'returns 403 to a %s',
    async (role) => {
      const { owner, member, team } = await teamWithMember(role)

      const res = await api.delete(`/api/teams/${team.id}/members/${owner.id}`, member.id)

      expect(res.status).toBe(403)
      expect(await roleOf(team.id, owner.id)).toBe(ROLE.ADMIN)
    },
  )

  it('returns 403 to someone outside the team', async () => {
    const { member, team } = await teamWithMember(ROLE.DEVELOPER)
    const outsider = await makeUser('outsider@example.com')

    const res = await api.delete(`/api/teams/${team.id}/members/${member.id}`, outsider.id)

    expect(res.status).toBe(403)
    expect(await roleOf(team.id, member.id)).toBe(ROLE.DEVELOPER)
  })

  it('returns 409 when trying to remove the owner', async () => {
    const { owner, member, team } = await teamWithMember(ROLE.ADMIN)

    const res = await api.delete(`/api/teams/${team.id}/members/${owner.id}`, member.id)

    expect(res.status).toBe(409)
    expect(res.json.error).toBe('Transfer ownership to another member before removing the owner')
    expect(await roleOf(team.id, owner.id)).toBe(ROLE.ADMIN)
  })

  it('returns 404 when the user is not in the team', async () => {
    const { owner, team } = await teamWithMember(ROLE.DEVELOPER)
    const outsider = await makeUser('outsider@example.com')

    const res = await api.delete(`/api/teams/${team.id}/members/${outsider.id}`, owner.id)

    expect(res.status).toBe(404)
    expect(await db.select().from(teamMembers)).toHaveLength(2)
  })

  it('returns 404 when the team does not exist', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.delete(
      `/api/teams/${crypto.randomUUID()}/members/${crypto.randomUUID()}`,
      me.id,
    )

    expect(res.status).toBe(404)
  })

  it.each([
    ['team id', 'banana', crypto.randomUUID()],
    ['user id', crypto.randomUUID(), 'banana'],
  ])('returns 400 when the %s is not a UUID', async (_label, teamId, userId) => {
    const me = await makeUser('me@example.com')

    const res = await api.delete(`/api/teams/${teamId}/members/${userId}`, me.id)

    expect(res.status).toBe(400)
  })

  it('returns 401 when nobody is logged in', async () => {
    const { member, team } = await teamWithMember(ROLE.DEVELOPER)

    const res = await api.delete(`/api/teams/${team.id}/members/${member.id}`)

    expect(res.status).toBe(401)
    expect(await roleOf(team.id, member.id)).toBe(ROLE.DEVELOPER)
  })
})

describe('GET /api/teams/:teamId/candidates', () => {
  function candidatesUrl(teamId: string, email: string) {
    return `/api/teams/${teamId}/candidates?email=${encodeURIComponent(email)}`
  }

  it.each([ROLE.ADMIN, ROLE.PROJECT_MANAGER])(
    'lets a %s find someone by email, returning only public details',
    async (role) => {
      const manager = await makeUser('manager@example.com')
      const target = await makeUser('target@example.com')
      const team = await seedTeam(manager.id, role)

      const res = await api.get(candidatesUrl(team.id, 'target@example.com'), manager.id)

      expect(res.status).toBe(200)
      expect(res.json).toEqual({
        userId: target.id,
        firstName: 'Test',
        lastName: 'User',
        email: 'target@example.com',
      })
    },
  )

  it.each([ROLE.SENIOR_DEVELOPER, ROLE.DEVELOPER])('returns 403 to a %s', async (role) => {
    const member = await makeUser('member@example.com')
    await makeUser('target@example.com')
    const team = await seedTeam(member.id, role)

    const res = await api.get(candidatesUrl(team.id, 'target@example.com'), member.id)

    expect(res.status).toBe(403)
    expect(res.json.email).toBeUndefined()
  })

  it('returns 403 to someone outside the team', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    await makeUser('target@example.com')
    const team = await seedTeam(owner.id)

    const res = await api.get(candidatesUrl(team.id, 'target@example.com'), outsider.id)

    expect(res.status).toBe(403)
  })

  it('returns 404 when nobody has that email', async () => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.get(candidatesUrl(team.id, 'nobody@example.com'), admin.id)

    expect(res.status).toBe(404)
    expect(res.json.error).toBe('No user with that email')
  })

  it('returns 409 when the person is already in the team', async () => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.get(candidatesUrl(team.id, 'admin@example.com'), admin.id)

    expect(res.status).toBe(409)
    expect(res.json.error).toBe('Already in this team')
  })

  it.each([
    ['email is missing', (teamId: string) => `/api/teams/${teamId}/candidates`],
    ['email is not an email', (teamId: string) => candidatesUrl(teamId, 'banana')],
  ])('returns 400 when %s', async (_label, url) => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.get(url(team.id), admin.id)

    expect(res.status).toBe(400)
  })

  it('returns 404 when the team does not exist', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.get(candidatesUrl(crypto.randomUUID(), 'me@example.com'), me.id)

    expect(res.status).toBe(404)
  })

  it('returns 401 when nobody is logged in', async () => {
    const admin = await makeUser('admin@example.com')
    const team = await seedTeam(admin.id)

    const res = await api.get(candidatesUrl(team.id, 'admin@example.com'))

    expect(res.status).toBe(401)
  })
})

describe('PATCH /api/teams/:teamId/owner', () => {
  async function ownerOf(teamId: string) {
    const [row] = await db
      .select({ ownerId: teams.ownerId })
      .from(teams)
      .where(eq(teams.id, teamId))
    return row?.ownerId
  }

  // A team owned by `owner` (an admin), plus one extra member with the given role.
  async function teamWithMember(role: Role) {
    const owner = await makeUser('owner@example.com')
    const member = await makeUser('member@example.com')
    const team = await seedTeam(owner.id)
    await db.insert(teamMembers).values({ teamId: team.id, userId: member.id, role })
    return { owner, member, team }
  }

  it('lets the owner hand over to a developer, who becomes an admin', async () => {
    const { owner, member, team } = await teamWithMember(ROLE.DEVELOPER)

    const res = await api.patch(`/api/teams/${team.id}/owner`, { userId: member.id }, owner.id)

    expect(res.status).toBe(200)
    expect(res.json.ownerId).toBe(member.id)
    expect(res.json.members).toEqual(
      expect.arrayContaining([expect.objectContaining({ userId: member.id, role: ROLE.ADMIN })]),
    )
    expect(await ownerOf(team.id)).toBe(member.id)
    expect(await roleOf(team.id, member.id)).toBe(ROLE.ADMIN)
    expect(await roleOf(team.id, owner.id)).toBe(ROLE.ADMIN) // old owner stays admin
  })

  it.each([ROLE.ADMIN, ROLE.PROJECT_MANAGER, ROLE.SENIOR_DEVELOPER, ROLE.DEVELOPER])(
    'returns 403 to a %s who is not the owner',
    async (role) => {
      const { owner, member, team } = await teamWithMember(role)

      // They try to make themselves the owner.
      const res = await api.patch(`/api/teams/${team.id}/owner`, { userId: member.id }, member.id)

      expect(res.status).toBe(403)
      expect(res.json.error).toBe('Only the owner or global admin can transfer ownership')
      expect(await ownerOf(team.id)).toBe(owner.id)
      expect(await roleOf(team.id, member.id)).toBe(role)
    },
  )

  it('returns 403 to someone outside the team', async () => {
    const { owner, team } = await teamWithMember(ROLE.DEVELOPER)
    const outsider = await makeUser('outsider@example.com')

    const res = await api.patch(`/api/teams/${team.id}/owner`, { userId: outsider.id }, outsider.id)

    expect(res.status).toBe(403)
    expect(await ownerOf(team.id)).toBe(owner.id)
  })

  it('returns 404 when the new owner is not in the team', async () => {
    const { owner, team } = await teamWithMember(ROLE.DEVELOPER)
    const outsider = await makeUser('outsider@example.com')

    const res = await api.patch(`/api/teams/${team.id}/owner`, { userId: outsider.id }, owner.id)

    expect(res.status).toBe(404)
    expect(res.json.error).toBe('That user is not a member of this team')
    expect(await ownerOf(team.id)).toBe(owner.id)
  })

  it('returns 409 when the owner picks themselves', async () => {
    const { owner, team } = await teamWithMember(ROLE.DEVELOPER)

    const res = await api.patch(`/api/teams/${team.id}/owner`, { userId: owner.id }, owner.id)

    expect(res.status).toBe(409)
    expect(res.json.error).toBe('You already own this team')
  })

  it('returns 404 when the team does not exist', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.patch(
      `/api/teams/${crypto.randomUUID()}/owner`,
      { userId: crypto.randomUUID() },
      me.id,
    )

    expect(res.status).toBe(404)
  })

  it.each([
    ['userId is missing', {}],
    ['userId is not a UUID', { userId: 'banana' }],
  ])('returns 400 when %s', async (_label, body) => {
    const { owner, team } = await teamWithMember(ROLE.DEVELOPER)

    const res = await api.patch(`/api/teams/${team.id}/owner`, body, owner.id)

    expect(res.status).toBe(400)
    expect(await ownerOf(team.id)).toBe(owner.id)
  })

  it('returns 400 when the team id is not a UUID', async () => {
    const me = await makeUser('me@example.com')

    const res = await api.patch('/api/teams/banana/owner', { userId: me.id }, me.id)

    expect(res.status).toBe(400)
  })

  it('returns 401 when nobody is logged in', async () => {
    const { owner, member, team } = await teamWithMember(ROLE.DEVELOPER)

    const res = await api.patch(`/api/teams/${team.id}/owner`, { userId: member.id })

    expect(res.status).toBe(401)
    expect(await ownerOf(team.id)).toBe(owner.id)
  })
})
