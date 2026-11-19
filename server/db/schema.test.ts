import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import { DEFAULT_USER_SETTINGS, users, userSettings } from './schema/index.ts'

// These tests talk to the database directly (no HTTP) to check the schema and migrations.
// testDb.ts builds the tables from the real files in drizzle/, so a schema change
// without a matching migration will fail here.

beforeEach(() => resetDb())

const validUser = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  password: 'hashed-password',
}

async function addUser(email = validUser.email) {
  const [user] = await db.insert(users).values({ ...validUser, email }).returning()
  return user
}

async function addUserSettings(userId: string, settings: Record<string, any>) {
  const [row] = await db.insert(userSettings).values({ userId, settings }).returning()
  return row
}

describe('users table', () => {
  it('fills in id and createdAt automatically', async () => {
    const user = await addUser()

    expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
    expect(user.createdAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })

  it('rejects a duplicate email', async () => {
    await addUser('same@example.com')
    await expect(addUser('same@example.com')).rejects.toThrow()
  })

  it.each(['firstName', 'lastName', 'email', 'password'] as const)(
      'rejects a missing %s',
      async (column) => {
        const incomplete = { ...validUser } as Partial<typeof validUser>
        delete incomplete[column]

        // The cast skips the type check on purpose: we are testing the database, not TypeScript
        await expect(
            db.insert(users).values(incomplete as typeof users.$inferInsert),
        ).rejects.toThrow()
      },
  )
})

describe('userSettings table', () => {
  it('stores the settings and fills in updatedAt automatically', async () => {
    const user = await addUser()

    const row = await addUserSettings(user.id, DEFAULT_USER_SETTINGS)

    expect(row.userId).toBe(user.id)
    expect(row.settings).toMatchObject(DEFAULT_USER_SETTINGS)
    expect(row.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })

  it('gets the settings back', async () => {
    const user = await addUser()
    await addUserSettings(user.id, DEFAULT_USER_SETTINGS)

    const found = db.query.userSettings
        .findFirst({ where: eq(userSettings.userId, user.id) })
        .sync()

    expect(found?.settings).toMatchObject(DEFAULT_USER_SETTINGS)
  })
})

// TODO: write project settings tests