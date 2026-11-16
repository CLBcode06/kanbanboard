
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest'

import type {
    Request,
    Response,
    NextFunction,
} from 'express'

import { requireTrustedOrigin } from './requireTrustedOrigin.ts'

// Mock Express request, response and next function.
function createMocks(origin?: string) {
    const req = {
        get: vi.fn((header: string) => {
            if (header.toLowerCase() === 'origin') {
                return origin
            }

            return undefined
        }),
    } as unknown as Request

    const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
    } as unknown as Response

    const next = vi.fn() as unknown as NextFunction

    return {
        req,
        res,
        next,
    }
}

describe('requireTrustedOrigin middleware', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
        vi.clearAllMocks()
    })

    it('allows requests from the trusted frontend origin', () => {
        vi.stubEnv('APP_ORIGIN', 'http://localhost:5173')

        const { req, res, next } = createMocks(
            'http://localhost:5173',
        )

        requireTrustedOrigin(req, res, next)

        expect(next).toHaveBeenCalledOnce()
        expect(res.status).not.toHaveBeenCalled()
        expect(res.json).not.toHaveBeenCalled()
    })

    it('rejects requests from an untrusted origin', () => {
        vi.stubEnv('APP_ORIGIN', 'http://localhost:5173')

        const { req, res, next } = createMocks(
            'http://malicious.example',
        )

        requireTrustedOrigin(req, res, next)

        expect(res.status).toHaveBeenCalledWith(403)
        expect(res.json).toHaveBeenCalledWith({
            error: 'Request origin is not permitted',
        })
        expect(next).not.toHaveBeenCalled()
    })

    it('rejects requests without an Origin header', () => {
        vi.stubEnv('APP_ORIGIN', 'http://localhost:5173')

        const { req, res, next } = createMocks()

        requireTrustedOrigin(req, res, next)

        expect(res.status).toHaveBeenCalledWith(403)
        expect(res.json).toHaveBeenCalledWith({
            error: 'Request origin could not be verified',
        })
        expect(next).not.toHaveBeenCalled()
    })

    it('rejects malformed Origin headers', () => {
        vi.stubEnv('APP_ORIGIN', 'http://localhost:5173')

        const { req, res, next } = createMocks(
            'not-a-valid-origin',
        )

        requireTrustedOrigin(req, res, next)

        expect(res.status).toHaveBeenCalledWith(403)
        expect(res.json).toHaveBeenCalledWith({
            error: 'Invalid request origin',
        })
        expect(next).not.toHaveBeenCalled()
    })

    it('rejects requests from a different port', () => {
        vi.stubEnv('APP_ORIGIN', 'http://localhost:5173')

        const { req, res, next } = createMocks(
            'http://localhost:3001',
        )

        requireTrustedOrigin(req, res, next)

        expect(res.status).toHaveBeenCalledWith(403)
        expect(res.json).toHaveBeenCalledWith({
            error: 'Request origin is not permitted',
        })
        expect(next).not.toHaveBeenCalled()
    })

    it('rejects requests from a different protocol', () => {
        vi.stubEnv('APP_ORIGIN', 'http://localhost:5173')

        const { req, res, next } = createMocks(
            'https://localhost:5173',
        )

        requireTrustedOrigin(req, res, next)

        expect(res.status).toHaveBeenCalledWith(403)
        expect(res.json).toHaveBeenCalledWith({
            error: 'Request origin is not permitted',
        })
        expect(next).not.toHaveBeenCalled()
    })

    it('throws an error when APP_ORIGIN is missing', () => {
        vi.stubEnv('APP_ORIGIN', '')

        const { req, res, next } = createMocks(
            'http://localhost:5173',
        )

        expect(() => {
            requireTrustedOrigin(req, res, next)
        }).toThrow(
            'APP_ORIGIN must be configured before accepting state-changing requests',
        )

        expect(next).not.toHaveBeenCalled()
    })

    it('throws an error when APP_ORIGIN is invalid', () => {
        vi.stubEnv('APP_ORIGIN', 'invalid-url')

        const { req, res, next } = createMocks(
            'http://localhost:5173',
        )

        expect(() => {
            requireTrustedOrigin(req, res, next)
        }).toThrow('APP_ORIGIN must be a valid URL')

        expect(next).not.toHaveBeenCalled()
    })

    it('rejects APP_ORIGIN values containing a path', () => {
        vi.stubEnv('APP_ORIGIN', 'http://localhost:5173/app')

        const { req, res, next } = createMocks(
            'http://localhost:5173',
        )

        expect(() => {
            requireTrustedOrigin(req, res, next)
        }).toThrow(
            'APP_ORIGIN must contain only a valid HTTP or HTTPS origin',
        )

        expect(next).not.toHaveBeenCalled()
    })
})
