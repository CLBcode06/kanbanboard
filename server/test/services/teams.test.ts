import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../testDb.ts'                 // NOT '../../db/index.ts'
import { resetTeamsDb } from '../teamsDb.ts'
import { users } from '../../db/schema/users.ts'
import { teams } from '../../db/schema/teams.ts'
import { teamMembers, ROLE } from '../../db/schema/teamMembers.ts'
import { createTeam } from '../../services/teams.ts'
import {and, eq} from "drizzle-orm";

vi.mock('../../db/index.ts', () => import('../testDb.ts'))

beforeEach(() => {
    resetTeamsDb()
    console.log('test db is:', (db as any).$client.name) // ':memory:' = good, 'data/app.db' = wrong
})

async function makeUser(email: string) {
    const [user] = await db
        .insert(users)
        .values({ firstName: 'Test', lastName: 'User', email, password: 'test-password' })
        .returning()
    return user
}

beforeEach(async () => {
    await db.delete(teamMembers)
    await db.delete(teams)
    await db.delete(users)
})

describe('createTeam', () => {
    it('creates a team owned by the given user', async () => {
        const owner = await makeUser('owner@example.com')

        const team = await createTeam(owner.id, { title: 'Core', description: 'Core team' })

        expect(team).toMatchObject({ title: 'Core', description: 'Core team', ownerId: owner.id })
        expect(team.id).toBeTruthy()
    })

    it('adds the owner as an admin member', async () => {
        const owner = await makeUser('owner@example.com')

        const team = await createTeam(owner.id, { title: 'Core', description: 'Core team' })

        const [membership] = await db
            .select()
            .from(teamMembers)
            .where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, owner.id)))
        expect(membership?.role).toBe(ROLE.ADMIN)
    })

    it('does not create a team when the owner does not exist', async () => {
        await expect(
            createTeam('missing-user', { title: 'Ghost', description: 'No owner' }),
        ).rejects.toThrow()

        expect(await db.select().from(teams)).toHaveLength(0)
        expect(await db.select().from(teamMembers)).toHaveLength(0)
    })
})