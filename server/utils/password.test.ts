
import { describe, expect, it } from 'vitest'

import {
    hashPassword,
    verifyPassword,
} from './password.ts'

describe('Password utility', () => {
    describe('hashPassword', () => {
        it('creates a hash using the expected scrypt format', async () => {
            const hash = await hashPassword('CorrectPassword123!')

            expect(hash).toMatch(
                /^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/,
            )
        })

        it('generates a different hash for the same password', async () => {
            const firstHash = await hashPassword('CorrectPassword123!')
            const secondHash = await hashPassword('CorrectPassword123!')

            expect(firstHash).not.toBe(secondHash)
        })

        it('does not store the original password', async () => {
            const password = 'CorrectPassword123!'
            const hash = await hashPassword(password)

            expect(hash).not.toContain(password)
        })
    })

    describe('verifyPassword', () => {
        it('accepts the correct password', async () => {
            const password = 'CorrectPassword123!'
            const hash = await hashPassword(password)

            await expect(
                verifyPassword(password, hash),
            ).resolves.toBe(true)
        })

        it('rejects an incorrect password', async () => {
            const hash = await hashPassword('CorrectPassword123!')

            await expect(
                verifyPassword('WrongPassword123!', hash),
            ).resolves.toBe(false)
        })

        it('rejects an invalid hash format', async () => {
            await expect(
                verifyPassword('CorrectPassword123!', 'invalid-hash'),
            ).resolves.toBe(false)
        })

        it('rejects a hash with an unsupported algorithm', async () => {
            const hash = 'bcrypt:abcdef:123456'

            await expect(
                verifyPassword('CorrectPassword123!', hash),
            ).resolves.toBe(false)
        })

        it('rejects a hash with an invalid salt', async () => {
            const hash = `scrypt:invalid:${'a'.repeat(128)}`

            await expect(
                verifyPassword('CorrectPassword123!', hash),
            ).resolves.toBe(false)
        })

        it('rejects a hash with an invalid derived key', async () => {
            const hash = `scrypt:${'a'.repeat(32)}:invalid`

            await expect(
                verifyPassword('CorrectPassword123!', hash),
            ).resolves.toBe(false)
        })

        it('rejects an empty password against a valid hash', async () => {
            const hash = await hashPassword('CorrectPassword123!')

            await expect(
                verifyPassword('', hash),
            ).resolves.toBe(false)
        })
    })
})
