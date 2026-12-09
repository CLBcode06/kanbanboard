
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mock the database and password utility before importing bootstrapAdmin.
const { mockSelect, mockInsert, mockHashPassword } = vi.hoisted(() => ({
    mockSelect: vi.fn(),
    mockInsert: vi.fn(),
    mockHashPassword: vi.fn(),
}))

vi.mock('../db/index.ts', () => ({
    db: {
        select: mockSelect,
        insert: mockInsert,
    },
}))

vi.mock('../utils/password.ts', () => ({
    hashPassword: mockHashPassword,
}))

import { bootstrapAdmin } from './bootstrapAdmin.ts'

describe('bootstrapAdmin', () => {
    let existingUser: any

    let mockGet: ReturnType<typeof vi.fn>
    let mockValues: ReturnType<typeof vi.fn>
    let mockRun: ReturnType<typeof vi.fn>

    beforeEach(() => {
        vi.clearAllMocks()
        vi.unstubAllEnvs()

        // Reset environment variables.
        delete process.env.ADMIN_EMAIL
        delete process.env.ADMIN_PASSWORD

        vi.stubEnv('NODE_ENV', 'development')

        existingUser = undefined

        mockGet = vi.fn(() => existingUser)
        mockValues = vi.fn()
        mockRun = vi.fn()

        mockSelect.mockReturnValue({
            from: vi.fn().mockReturnValue({
                where: vi.fn().mockReturnValue({
                    get: mockGet,
                }),
            }),
        })

        mockInsert.mockReturnValue({
            values: mockValues.mockReturnValue({
                run: mockRun,
            }),
        })

        mockHashPassword.mockResolvedValue('hashed-password')
    })

    describe('Account creation', () => {
        it('should create a global administrator when one does not exist', async () => {
            await bootstrapAdmin()

            expect(mockHashPassword).toHaveBeenCalledWith('admin')

            expect(mockValues).toHaveBeenCalledWith({
                firstName: 'Global',
                lastName: 'Administrator',
                email: 'admin@local.invalid',
                password: 'hashed-password',
                isSuperAdmin: true,
            })

            expect(mockRun).toHaveBeenCalledOnce()
        })

        it('should hash the password before inserting the account', async () => {
            const callOrder: string[] = []

            mockHashPassword.mockImplementation(async () => {
                callOrder.push('hash')
                return 'hashed-password'
            })

            mockValues.mockImplementation(() => {
                callOrder.push('insert')
                return {
                    run: mockRun,
                }
            })

            await bootstrapAdmin()

            expect(callOrder).toEqual(['hash', 'insert'])
        })

        it('should normalise the administrator email', async () => {
            process.env.ADMIN_EMAIL = '  ADMIN@EXAMPLE.COM  '

            await bootstrapAdmin()

            expect(mockValues).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: 'admin@example.com',
                }),
            )
        })

        it('should use the configured administrator email', async () => {
            process.env.ADMIN_EMAIL = 'owner@example.com'

            await bootstrapAdmin()

            expect(mockValues).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: 'owner@example.com',
                }),
            )
        })
    })

    describe('Existing accounts', () => {
        it('should not create another account if a super admin already exists', async () => {
            existingUser = {
                id: 'existing-admin-id',
                email: 'admin@local.invalid',
                isSuperAdmin: true,
            }

            await expect(bootstrapAdmin()).resolves.toBeUndefined()

            expect(mockHashPassword).not.toHaveBeenCalled()
            expect(mockInsert).not.toHaveBeenCalled()
            expect(mockRun).not.toHaveBeenCalled()
        })

        it('should throw an error if the configured email belongs to a normal user', async () => {
            existingUser = {
                id: 'existing-user-id',
                email: 'admin@local.invalid',
                isSuperAdmin: false,
            }

            await expect(bootstrapAdmin()).rejects.toThrow(
                'already belongs to a non-admin user',
            )

            expect(mockHashPassword).not.toHaveBeenCalled()
            expect(mockInsert).not.toHaveBeenCalled()
        })
    })

    describe('Production password requirements', () => {
        beforeEach(() => {
            vi.stubEnv('NODE_ENV', 'production')
        })

        it('should reject production when ADMIN_PASSWORD is missing', async () => {
            await expect(bootstrapAdmin()).rejects.toThrow(
                'Production requires ADMIN_PASSWORD',
            )

            expect(mockInsert).not.toHaveBeenCalled()
        })

        it('should reject the default development password in production', async () => {
            process.env.ADMIN_PASSWORD = 'admin'

            await expect(bootstrapAdmin()).rejects.toThrow(
                'Production requires ADMIN_PASSWORD',
            )

            expect(mockInsert).not.toHaveBeenCalled()
        })

        it('should reject production passwords shorter than 16 characters', async () => {
            process.env.ADMIN_PASSWORD = 'shortpassword'

            await expect(bootstrapAdmin()).rejects.toThrow(
                'Production requires ADMIN_PASSWORD',
            )

            expect(mockInsert).not.toHaveBeenCalled()
        })

        it('should allow a production password containing at least 16 characters', async () => {
            process.env.ADMIN_PASSWORD = 'secure-production-password'

            await expect(bootstrapAdmin()).resolves.toBeUndefined()

            expect(mockHashPassword).toHaveBeenCalledWith(
                'secure-production-password',
            )

            expect(mockValues).toHaveBeenCalledWith(
                expect.objectContaining({
                    password: 'hashed-password',
                    isSuperAdmin: true,
                }),
            )

            expect(mockRun).toHaveBeenCalledOnce()
        })
    })

    describe('Development configuration', () => {
        it('should allow the default development password', async () => {
            await expect(bootstrapAdmin()).resolves.toBeUndefined()

            expect(mockHashPassword).toHaveBeenCalledWith('admin')
            expect(mockRun).toHaveBeenCalledOnce()
        })

        it('should use a custom development password when configured', async () => {
            process.env.ADMIN_PASSWORD = 'my-custom-password'

            await bootstrapAdmin()

            expect(mockHashPassword).toHaveBeenCalledWith(
                'my-custom-password',
            )
        })
    })
})
