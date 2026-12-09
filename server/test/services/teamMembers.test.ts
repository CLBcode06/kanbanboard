import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../testDb.ts' // NOT '../../db/index.ts'
import { resetTeamsDb } from '../teamsDb.ts'
import { users } from '../../db/schema/users.ts'
import { teams } from '../../db/schema/teams.ts'
import { teamMembers, ROLE, type Role } from '../../db/schema/teamMembers.ts'
import {
  addUserToTeam,
  findCandidateByEmail,
  insertTeamMember,
  removeTeamMember,
} from '../../services/teamMembers.ts'
import { and, eq } from 'drizzle-orm'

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

async function makeTeam(ownerId: string) {
  const [team] = await db
    .insert(teams)
    .values({ title: 'Team', description: 'A team', ownerId })
    .returning()
  return team
}

// Puts a user in a team with a specific role, bypassing the permission checks.
async function join(teamId: string, userId: string, role: Role) {
  await insertTeamMember(db, teamId, userId, role)
}

async function roleOf(teamId: string, userId: string) {
  const [row] = await db
    .select({ role: teamMembers.role })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
  return row?.role
}

beforeEach(async () => {
  await db.delete(teamMembers)
  await db.delete(teams)
  await db.delete(users)
})

describe('insertTeamMember', () => {
  it('inserts a member with the given role', async () => {
    const owner = await makeUser('owner@example.com')
    const team = await makeTeam(owner.id)

    const [member] = await insertTeamMember(db, team.id, owner.id, ROLE.SENIOR_DEVELOPER)

    expect(member).toMatchObject({ teamId: team.id, userId: owner.id, role: ROLE.SENIOR_DEVELOPER })
  })

  it('returns nothing instead of throwing when the user is already a member', async () => {
    const owner = await makeUser('owner@example.com')
    const team = await makeTeam(owner.id)
    await insertTeamMember(db, team.id, owner.id, ROLE.ADMIN)

    const result = await insertTeamMember(db, team.id, owner.id, ROLE.DEVELOPER)

    expect(result).toHaveLength(0)
    expect(await roleOf(team.id, owner.id)).toBe(ROLE.ADMIN) // original role untouched
  })
})

describe('addUserToTeam', () => {
  it('lets an admin add a user (as a developer by default)', async () => {
    const admin = await makeUser('admin@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await makeTeam(admin.id)
    await join(team.id, admin.id, ROLE.ADMIN)

    await addUserToTeam(admin.id, team.id, newbie.id)

    expect(await roleOf(team.id, newbie.id)).toBe(ROLE.DEVELOPER)
  })

  it('lets a project manager add a user with a chosen role', async () => {
    const pm = await makeUser('pm@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await makeTeam(pm.id)
    await join(team.id, pm.id, ROLE.PROJECT_MANAGER)

    await addUserToTeam(pm.id, team.id, newbie.id, ROLE.SENIOR_DEVELOPER)

    expect(await roleOf(team.id, newbie.id)).toBe(ROLE.SENIOR_DEVELOPER)
  })

  it('rejects a developer trying to add someone', async () => {
    const dev = await makeUser('dev@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await makeTeam(dev.id)
    await join(team.id, dev.id, ROLE.DEVELOPER)

    await expect(addUserToTeam(dev.id, team.id, newbie.id)).rejects.toThrow(/not authorized/i)
    expect(await roleOf(team.id, newbie.id)).toBeUndefined()
  })

  it('rejects someone who is not in the team', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, owner.id, ROLE.ADMIN)

    await expect(addUserToTeam(outsider.id, team.id, newbie.id)).rejects.toThrow(/not authorized/i)
  })

  it('does not let a non-member add themselves, even if they manage another team', async () => {
    const owner = await makeUser('owner@example.com')
    const manager = await makeUser('manager@example.com')
    const teamA = await makeTeam(owner.id)
    const teamB = await makeTeam(manager.id)
    await join(teamA.id, owner.id, ROLE.ADMIN)
    await join(teamB.id, manager.id, ROLE.ADMIN)

    await expect(addUserToTeam(manager.id, teamA.id, manager.id)).rejects.toThrow(/not authorized/i)
    expect(await roleOf(teamA.id, manager.id)).toBeUndefined()
  })

  it('stops a project manager from creating an admin', async () => {
    const pm = await makeUser('pm@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await makeTeam(pm.id)
    await join(team.id, pm.id, ROLE.PROJECT_MANAGER)

    await expect(addUserToTeam(pm.id, team.id, newbie.id, ROLE.ADMIN)).rejects.toThrow(
      /not authorized/i,
    )
    expect(await roleOf(team.id, newbie.id)).toBeUndefined()
  })

  it('lets an admin create another admin', async () => {
    const admin = await makeUser('admin@example.com')
    const newbie = await makeUser('new@example.com')
    const team = await makeTeam(admin.id)
    await join(team.id, admin.id, ROLE.ADMIN)

    await addUserToTeam(admin.id, team.id, newbie.id, ROLE.ADMIN)

    expect(await roleOf(team.id, newbie.id)).toBe(ROLE.ADMIN)
  })

  it('throws when the user being added does not exist', async () => {
    const admin = await makeUser('admin@example.com')
    const team = await makeTeam(admin.id)
    await join(team.id, admin.id, ROLE.ADMIN)

    await expect(addUserToTeam(admin.id, team.id, 'missing-user')).rejects.toThrow(/not found/i)
  })

  it('throws when the user is already in the team', async () => {
    const admin = await makeUser('admin@example.com')
    const member = await makeUser('member@example.com')
    const team = await makeTeam(admin.id)
    await join(team.id, admin.id, ROLE.ADMIN)
    await join(team.id, member.id, ROLE.DEVELOPER)

    await expect(
      addUserToTeam(admin.id, team.id, member.id, ROLE.SENIOR_DEVELOPER),
    ).rejects.toThrow()
    expect(await roleOf(team.id, member.id)).toBe(ROLE.DEVELOPER) // role not overwritten
  })
})

describe('removeTeamMember', () => {
  it('removes a member', async () => {
    const owner = await makeUser('owner@example.com')
    const dev = await makeUser('dev@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, owner.id, ROLE.ADMIN)
    await join(team.id, dev.id, ROLE.DEVELOPER)

    expect(removeTeamMember(team.id, dev.id)).toBe('removed')
    expect(await roleOf(team.id, dev.id)).toBeUndefined()
  })

  it('can remove another admin who is not the owner', async () => {
    const owner = await makeUser('owner@example.com')
    const admin = await makeUser('admin@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, owner.id, ROLE.ADMIN)
    await join(team.id, admin.id, ROLE.ADMIN)

    expect(removeTeamMember(team.id, admin.id)).toBe('removed')
    expect(await roleOf(team.id, admin.id)).toBeUndefined()
  })

  it('refuses to remove the owner', async () => {
    const owner = await makeUser('owner@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, owner.id, ROLE.ADMIN)

    expect(removeTeamMember(team.id, owner.id)).toBe('is_owner')
    expect(await roleOf(team.id, owner.id)).toBe(ROLE.ADMIN) // still in the team
  })

  it('reports a user who is not in the team, and deletes nothing', async () => {
    const owner = await makeUser('owner@example.com')
    const outsider = await makeUser('outsider@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, owner.id, ROLE.ADMIN)

    expect(removeTeamMember(team.id, outsider.id)).toBe('not_member')
    expect(await db.select().from(teamMembers)).toHaveLength(1)
  })

  it('reports a team that does not exist', () => {
    expect(removeTeamMember(crypto.randomUUID(), crypto.randomUUID())).toBe('not_member')
  })

  it('leaves everyone else in the team alone', async () => {
    const owner = await makeUser('owner@example.com')
    const dev1 = await makeUser('dev1@example.com')
    const dev2 = await makeUser('dev2@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, owner.id, ROLE.ADMIN)
    await join(team.id, dev1.id, ROLE.DEVELOPER)
    await join(team.id, dev2.id, ROLE.DEVELOPER)

    removeTeamMember(team.id, dev1.id)

    expect(await roleOf(team.id, owner.id)).toBe(ROLE.ADMIN)
    expect(await roleOf(team.id, dev2.id)).toBe(ROLE.DEVELOPER)
  })
})

describe('findCandidateByEmail', () => {
  it('finds someone by exact email, returning only public details', async () => {
    const owner = await makeUser('owner@example.com')
    const dev = await makeUser('dev@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, owner.id, ROLE.ADMIN)

    const result = findCandidateByEmail(team.id, 'dev@example.com')

    expect(result).toEqual({
      status: 'found',
      user: { userId: dev.id, firstName: 'Test', lastName: 'User', email: 'dev@example.com' },
    })
  })

  it('ignores capitals and surrounding spaces', async () => {
    const owner = await makeUser('owner@example.com')
    const dev = await makeUser('dev@example.com')
    const team = await makeTeam(owner.id)

    const result = findCandidateByEmail(team.id, '  DEV@Example.com ')

    expect(result).toMatchObject({ status: 'found', user: { userId: dev.id } })
  })

  it('reports an email nobody has', async () => {
    const owner = await makeUser('owner@example.com')
    const team = await makeTeam(owner.id)

    expect(findCandidateByEmail(team.id, 'nobody@example.com')).toEqual({ status: 'not_found' })
  })

  it('does not match part of an email', async () => {
    const owner = await makeUser('owner@example.com')
    await makeUser('dev@example.com')
    const team = await makeTeam(owner.id)

    expect(findCandidateByEmail(team.id, 'dev@example.co')).toEqual({ status: 'not_found' })
  })

  it('reports someone already in the team', async () => {
    const owner = await makeUser('owner@example.com')
    const dev = await makeUser('dev@example.com')
    const team = await makeTeam(owner.id)
    await join(team.id, dev.id, ROLE.DEVELOPER)

    expect(findCandidateByEmail(team.id, 'dev@example.com')).toEqual({ status: 'already_member' })
  })
})
