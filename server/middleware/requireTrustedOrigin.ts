
import type {
    Request,
    Response,
    NextFunction,
} from 'express'

/**
 * Read the explicitly configured frontend origin.
 *
 * Do not derive the trusted origin from the incoming
 * Host header, because that header is client-controlled.
 */
function getTrustedOrigin(): string {
    const configuredOrigin = process.env.APP_ORIGIN

    if (!configuredOrigin) {
        throw new Error(
            'APP_ORIGIN must be configured before accepting state-changing requests',
        )
    }

    let trustedOrigin: URL

    try {
        trustedOrigin = new URL(configuredOrigin)
    } catch {
        throw new Error('APP_ORIGIN must be a valid URL')
    }

    if (
        trustedOrigin.origin !== configuredOrigin ||
        !['http:', 'https:'].includes(trustedOrigin.protocol)
    ) {
        throw new Error(
            'APP_ORIGIN must contain only a valid HTTP or HTTPS origin',
        )
    }

    return trustedOrigin.origin
}

/**
 * Reject state-changing browser requests that do not
 * originate from the explicitly trusted frontend.
 */
export function requireTrustedOrigin(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const origin = req.get('Origin')

    // Requests without an Origin header are not accepted.
    if (!origin) {
        res.status(403).json({
            error: 'Request origin could not be verified',
        })
        return
    }

    let requestOrigin: string

    try {
        requestOrigin = new URL(origin).origin
    } catch {
        res.status(403).json({
            error: 'Invalid request origin',
        })
        return
    }

    if (requestOrigin !== getTrustedOrigin()) {
        res.status(403).json({
            error: 'Request origin is not permitted',
        })
        return
    }

    next()
}
