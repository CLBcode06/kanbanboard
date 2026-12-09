import { beforeEach, describe, expect, it, vi } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { db } from '../testDb.ts'
import { resetTeamsDb } from '../teamsDb.ts'
import { users } from '../../db/schema/users.ts'
import { teams } from '../../db/schema/teams.ts'
import { teamMembers, ROLE } from '../../db/schema/teamMembers.ts'
import {
  canManageTeam,
  createTeam,
  getMemberRole,
  getTeamsForUser,
  getTeamWithMembers,
  transferOwnership,
  updateTeam,
} from '../../services/teams.ts'

vi.mock('../../db/index.ts', () => import('../testDb.ts'))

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

describe('createTeam', () => {
  it('creates a team owned by the given user', async () => {
    const owner = await makeUser('owner@example.com')

    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })

    expect(team).toMatchObject({ title: 'Core', description: 'Core team', ownerId: owner.id })
    expect(team.id).toBeTruthy()
  })

  it('adds the owner as an admin member', async () => {
    const owner = await makeUser('owner@example.com')

    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })

    const [membership] = await db
      .select()
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, owner.id)))
    expect(membership?.role).toBe(ROLE.ADMIN)
  })

  it('does not create a team when the owner does not exist', async () => {
    expect(() => createTeam('missing-user', { title: 'Ghost', description: 'No owner' })).toThrow()

    expect(await db.select().from(teams)).toHaveLength(0)
    expect(await db.select().from(teamMembers)).toHaveLength(0)
  })
})

describe('getTeamsForUser', () => {
  it("lists the user's teams in title order, with their role in each", async () => {
    const me = await makeUser('me@example.com')
    const other = await makeUser('other@example.com')
    const zebra = createTeam(me.id, { title: 'Zebra', description: 'Z' })
    const alpha = createTeam(other.id, { title: 'Alpha', description: 'A' })
    await db.insert(teamMembers).values({ teamId: alpha.id, userId: me.id })
    createTeam(other.id, { title: 'Not mine', description: 'N' })

    const result = getTeamsForUser(me.id)

    expect(result.map((t) => [t.title, t.role])).toEqual([
      ['Alpha', ROLE.DEVELOPER],
      ['Zebra', ROLE.ADMIN],
    ])
    expect(result[1].id).toBe(zebra.id)
  })

  it('returns an empty list for a user with no teams', async () => {
    const me = await makeUser('me@example.com')

    expect(getTeamsForUser(me.id)).toEqual([])
  })
})

describe('getMemberRole', () => {
  it("returns the user's role in the team", async () => {
    const owner = await makeUser('owner@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })

    expect(getMemberRole(team.id, owner.id)).toBe(ROLE.ADMIN)
  })

  it('returns undefined for a non-member or a missing team', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })

    expect(getMemberRole(team.id, outsider.id)).toBeUndefined()
    expect(getMemberRole(crypto.randomUUID(), owner.id)).toBeUndefined()
  })
})

describe('canManageTeam', () => {
  it.each([
    [ROLE.ADMIN, true],
    [ROLE.PROJECT_MANAGER, true],
    [ROLE.SENIOR_DEVELOPER, false],
    [ROLE.DEVELOPER, false],
    [undefined, false],
  ])('%s -> %s', (role, expected) => {
    expect(canManageTeam(role)).toBe(expected)
  })
})

describe('getTeamWithMembers', () => {
  it('returns the team with member details and no passwords', async () => {
    const owner = await makeUser('owner@example.com')
    const dev = await makeUser('dev@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })
    await db.insert(teamMembers).values({ teamId: team.id, userId: dev.id })

    const result = getTeamWithMembers(team.id)

    expect(result).toMatchObject({ id: team.id, title: 'Core' })
    expect(result?.members).toHaveLength(2)
    expect(result?.members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: owner.id, email: 'owner@example.com', role: ROLE.ADMIN }),
        expect.objectContaining({ userId: dev.id, email: 'dev@example.com', role: ROLE.DEVELOPER }),
      ]),
    )
    for (const member of result?.members ?? []) {
      expect(member).not.toHaveProperty('password')
    }
  })

  it('returns undefined when the team does not exist', () => {
    expect(getTeamWithMembers(crypto.randomUUID())).toBeUndefined()
  })
})

describe('updateTeam', () => {
  it('changes only the given fields and returns the updated team', async () => {
    const owner = await makeUser('owner@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })

    const updated = updateTeam(team.id, { title: 'Renamed' })

    expect(updated).toMatchObject({ id: team.id, title: 'Renamed', description: 'Core team' })
  })

  it('returns undefined when the team does not exist', () => {
    expect(updateTeam(crypto.randomUUID(), { title: 'Ghost' })).toBeUndefined()
  })
})

describe('transferOwnership', () => {
  // Reads the owner straight from the database, so the tests check what was really saved.
  function ownerOf(teamId: string) {
    return db.select({ ownerId: teams.ownerId }).from(teams).where(eq(teams.id, teamId)).get()
      ?.ownerId
  }

  it('hands ownership to a developer and promotes them to admin', async () => {
    const owner = await makeUser('owner@example.com')
    const dev = await makeUser('dev@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })
    await db.insert(teamMembers).values({ teamId: team.id, userId: dev.id, role: ROLE.DEVELOPER })

    expect(transferOwnership(team.id, dev.id)).toBe('transferred')
    expect(ownerOf(team.id)).toBe(dev.id)
    expect(getMemberRole(team.id, dev.id)).toBe(ROLE.ADMIN)
  })

  it('keeps an existing admin as admin', async () => {
    const owner = await makeUser('owner@example.com')
    const admin = await makeUser('admin@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })
    await db.insert(teamMembers).values({ teamId: team.id, userId: admin.id, role: ROLE.ADMIN })

    expect(transferOwnership(team.id, admin.id)).toBe('transferred')
    expect(ownerOf(team.id)).toBe(admin.id)
    expect(getMemberRole(team.id, admin.id)).toBe(ROLE.ADMIN)
  })

  it('leaves the old owner in the team as an admin', async () => {
    const owner = await makeUser('owner@example.com')
    const dev = await makeUser('dev@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })
    await db.insert(teamMembers).values({ teamId: team.id, userId: dev.id, role: ROLE.DEVELOPER })

    transferOwnership(team.id, dev.id)

    expect(getMemberRole(team.id, owner.id)).toBe(ROLE.ADMIN)
  })

  it('refuses someone who is not in the team, and changes nothing', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })

    expect(transferOwnership(team.id, outsider.id)).toBe('not_member')
    expect(ownerOf(team.id)).toBe(owner.id)
    expect(getMemberRole(team.id, outsider.id)).toBeUndefined()
  })

  it('reports when the person already owns the team, and changes nothing', async () => {
    const owner = await makeUser('owner@example.com')
    const team = createTeam(owner.id, { title: 'Core', description: 'Core team' })

    expect(transferOwnership(team.id, owner.id)).toBe('already_owner')
    expect(ownerOf(team.id)).toBe(owner.id)
    expect(getMemberRole(team.id, owner.id)).toBe(ROLE.ADMIN)
  })
})
