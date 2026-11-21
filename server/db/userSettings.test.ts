import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import { DEFAULT_USER_SETTINGS, users, userSettings } from './schema/index.ts'

// These tests talk to the database directly (no HTTP) to check the schema and migrations.

beforeEach(() => resetDb())

const validUser = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    password: 'hashed-password',
}

// Each settings row belongs to a user, so every test needs one first
async function addUser(email = validUser.email) {
    const [user] = await db.insert(users).values({ ...validUser, email }).returning()
    return user
}

async function addUserSettings(userId: string, settings: Record<string, any>) {
    const [row] = await db.insert(userSettings).values({ userId, settings }).returning()
    return row
}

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