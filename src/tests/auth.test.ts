import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCurrentUserId } from '../auth'

describe('getCurrentUserId (development-user adapter)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('does not call the API when the development-user flag is not set', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    expect(await getCurrentUserId()).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('returns the development user id from the API when the flag is set', async () => {
    vi.stubEnv('VITE_DEV_USER', '1')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ userId: 'dev-user-1' }), { status: 200 })),
    )

    expect(await getCurrentUserId()).toBe('dev-user-1')
  })

  it('returns null when the API responds with an error status', async () => {
    vi.stubEnv('VITE_DEV_USER', '1')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Not found', { status: 404 })))

    expect(await getCurrentUserId()).toBeNull()
  })

  it('returns null when the API response has no string userId', async () => {
    vi.stubEnv('VITE_DEV_USER', '1')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ userId: 42 }), { status: 200 })),
    )

    expect(await getCurrentUserId()).toBeNull()
  })

  it('returns null when the API is unreachable', async () => {
    vi.stubEnv('VITE_DEV_USER', '1')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down')
      }),
    )

    expect(await getCurrentUserId()).toBeNull()
  })
})
