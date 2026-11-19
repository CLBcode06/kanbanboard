import { beforeEach, describe, expect, it } from 'vitest'
import { db, resetDb } from '../test/testDb.ts'
import { users } from './schema/users.ts'

beforeEach(() => resetDb())

const validUser = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    password: 'hashed-password',
}

describe('users table', () => {
    describe('defaults', () => {
        it('generates a UUID id and a createdAt timestamp', async () => {
            const [user] = await db.insert(users).values(validUser).returning()

            expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
            expect(user.createdAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
        })

        it('gives every user a different id', async () => {
            const [a] = await db.insert(users).values(validUser).returning()
            const [b] = await db.insert(users).values({ ...validUser, email: 'b@example.com' }).returning()

            expect(a.id).not.toBe(b.id)
        })
    })

    describe('constraints', () => {
        it('rejects a duplicate email', async () => {
            await db.insert(users).values(validUser)

            await expect(
                db.insert(users).values({ ...validUser }),
            ).rejects.toThrow()
        })

        // One test per required column, so a failure tells you exactly which one broke
        it.each(['firstName', 'lastName', 'email', 'password'] as const)(
            'rejects a missing %s',
            async (column) => {
                const { [column]: _removed, ...incomplete } = validUser

                // @ts-expect-error the type requires it, but we want to check the database too
                await expect(db.insert(users).values(incomplete)).rejects.toThrow()
            },
        )
    })
})