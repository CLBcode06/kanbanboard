import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import { users } from './schema/users.ts'
import { teams } from './schema/teams.ts'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

beforeEach(() => {
  resetDb()
})

async function seedUser(id = 'user-1') {
  const [user] = await db
    .insert(users)
    .values({
      id,
      email: `${id}@example.com`,
      firstName: 'Grace',
      lastName: 'Hopper',
      password: 'hashed-pw',
    })
    .returning()
  return user
}

describe('teams schema', () => {
  it('inserts a team with auto-generated UUID and createdAt timestamp', async () => {
    const owner = await seedUser()

    const [created] = await db
      .insert(teams)
      .values({
        title: 'Backend Team',
        description: 'Maintains APIs and database services',
        ownerId: owner.id,
      })
      .returning()

    expect(created.id).toMatch(UUID_REGEX)
    expect(created.title).toBe('Backend Team')
    expect(created.description).toBe('Maintains APIs and database services')
    expect(created.ownerId).toBe(owner.id)
    expect(created.createdAt).toBeTruthy()
  })

  it('supports querying and updating team fields', async () => {
    const owner = await seedUser()

    await db.insert(teams).values({
      id: 'team-1',
      title: 'Platform',
      description: 'Initial description',
      ownerId: owner.id,
    })

    await db
      .update(teams)
      .set({ title: 'Core Platform', description: 'Updated description' })
      .where(eq(teams.id, 'team-1'))

    const [updated] = await db.select().from(teams).where(eq(teams.id, 'team-1'))
    expect(updated.title).toBe('Core Platform')
    expect(updated.description).toBe('Updated description')
  })

  it('enforces NOT NULL constraints on title, description, and ownerId', async () => {
    const owner = await seedUser()

    await expect(
      db.insert(teams).values({
        title: null as unknown as string,
        description: 'Desc',
        ownerId: owner.id,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: teams\.title/)

    await expect(
      db.insert(teams).values({
        title: 'Title',
        description: null as unknown as string,
        ownerId: owner.id,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: teams\.description/)

    await expect(
      db.insert(teams).values({
        title: 'Title',
        description: 'Desc',
        ownerId: null as unknown as string,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: teams\.owner_id/)
  })

  it('enforces foreign key on ownerId and cascades when owner user is deleted', async () => {
    await expect(
      db.insert(teams).values({
        title: 'Ghost Team',
        description: 'No owner',
        ownerId: 'missing-user',
      }),
    ).rejects.toThrow(/FOREIGN KEY constraint failed/)

    const owner = await seedUser()
    await db.insert(teams).values({
      id: 'team-cascade',
      title: 'Cascade Team',
      description: 'Deleted with owner',
      ownerId: owner.id,
    })

    await db.delete(users).where(eq(users.id, owner.id))
    expect(await db.select().from(teams)).toHaveLength(0)
  })
})
