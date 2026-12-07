import {
    randomBytes,
    scrypt as scryptCallback,
    timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)

const KEY_LENGTH = 64
const SALT_LENGTH = 16

// Hash a password with a unique random salt
export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH)

    const derivedKey = (await scrypt(
        password,
        salt,
        KEY_LENGTH,
    )) as Buffer

    return `scrypt$${salt.toString('hex')}$${derivedKey.toString('hex')}`
}

// Check whether a password matches its stored hash
export async function verifyPassword(
    password: string,
    storedHash: string,
): Promise<boolean> {
    const [algorithm, saltHex, keyHex, extra] = storedHash.split('$')

    if (
        algorithm !== 'scrypt' ||
        !saltHex ||
        !keyHex ||
        extra !== undefined
    ) {
        return false
    }

    try {
        const salt = Buffer.from(saltHex, 'hex')
        const expectedKey = Buffer.from(keyHex, 'hex')

        if (
            salt.length !== SALT_LENGTH ||
            expectedKey.length !== KEY_LENGTH
        ) {
            return false
        }

        const actualKey = (await scrypt(
            password,
            salt,
            expectedKey.length,
        )) as Buffer

        return timingSafeEqual(actualKey, expectedKey)
    } catch {
        return false
    }
}

// Identify passwords that have already been hashed
export function isPasswordHash(value: string): boolean {
    return value.startsWith('scrypt$')
}
