import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import { users } from './schema/users.ts'
import { projects } from './schema/projects.ts'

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
      firstName: 'Ada',
      lastName: 'Lovelace',
      password: 'hashed-pw',
    })
    .returning()
  return user
}

describe('projects schema', () => {
  it('inserts a project with auto-generated UUID and timestamps when omitted', async () => {
    const owner = await seedUser()

    const [created] = await db
      .insert(projects)
      .values({
        name: 'Core Platform',
        ownerId: owner.id,
      })
      .returning()

    expect(created.id).toMatch(UUID_REGEX)
    expect(created.name).toBe('Core Platform')
    expect(created.ownerId).toBe(owner.id)
    expect(created.createdAt).toBeTruthy()
    expect(created.updatedAt).toBeTruthy()
  })

  it('supports querying, updating, and explicit field overrides', async () => {
    const owner = await seedUser()

    await db.insert(projects).values({
      id: 'proj-1',
      name: 'Initial Name',
      ownerId: owner.id,
      createdAt: '2026-12-01 10:00:00',
      updatedAt: '2026-12-01 10:00:00',
    })

    await db
      .update(projects)
      .set({ name: 'Renamed Project', updatedAt: '2026-12-02 12:00:00' })
      .where(eq(projects.id, 'proj-1'))

    const [fetched] = await db.select().from(projects).where(eq(projects.id, 'proj-1'))
    expect(fetched.name).toBe('Renamed Project')
    expect(fetched.createdAt).toBe('2026-12-01 10:00:00')
    expect(fetched.updatedAt).toBe('2026-12-02 12:00:00')
  })

  it('enforces NOT NULL constraints on name and ownerId', async () => {
    const owner = await seedUser()

    await expect(
      db.insert(projects).values({
        name: null as unknown as string,
        ownerId: owner.id,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: projects\.name/)

    await expect(
      db.insert(projects).values({
        name: 'Orphan Project',
        ownerId: null as unknown as string,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: projects\.owner_id/)
  })

  it('enforces foreign key on ownerId and cascades when the owner user is deleted', async () => {
    await expect(
      db.insert(projects).values({
        name: 'Invalid Owner Project',
        ownerId: 'missing-user',
      }),
    ).rejects.toThrow(/FOREIGN KEY constraint failed/)

    const owner = await seedUser()
    await db.insert(projects).values({
      id: 'proj-cascade',
      name: 'Cascade Project',
      ownerId: owner.id,
    })

    await db.delete(users).where(eq(users.id, owner.id))
    expect(await db.select().from(projects)).toHaveLength(0)
  })
})
