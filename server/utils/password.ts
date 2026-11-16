
import {
    randomBytes,
    scrypt as scryptCallback,
    timingSafeEqual,
} from 'node:crypto'

import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)

const SALT_LENGTH = 16
const KEY_LENGTH = 64

/**
 * Hashes a password using Node.js scrypt.
 *
 * Format:
 * scrypt:<salt>:<derived-key>
 *
 * This preserves compatibility with existing account hashes.
 */
export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH).toString('hex')

    const derivedKey = (await scrypt(
        password,
        salt,
        KEY_LENGTH,
    )) as Buffer

    return `scrypt:${salt}:${derivedKey.toString('hex')}`
}

/**
 * Verifies a password against an existing scrypt hash.
 *
 * Uses timingSafeEqual to avoid ordinary
 * timing-based comparison of password hashes.
 */
export async function verifyPassword(
    password: string,
    storedHash: string,
): Promise<boolean> {
    const parts = storedHash.split(':')

    if (parts.length !== 3 || parts[0] !== 'scrypt') {
        return false
    }

    const [, salt, storedKeyHex] = parts

    // Validate the expected salt and derived-key lengths.
    if (
        !new RegExp(`^[a-f0-9]{${SALT_LENGTH * 2}}$`).test(salt) ||
        !new RegExp(`^[a-f0-9]{${KEY_LENGTH * 2}}$`).test(storedKeyHex)
    ) {
        return false
    }

    const storedKey = Buffer.from(storedKeyHex, 'hex')

    const derivedKey = (await scrypt(
        password,
        salt,
        KEY_LENGTH,
    )) as Buffer

    return timingSafeEqual(storedKey, derivedKey)
}
