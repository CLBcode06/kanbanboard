import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api'
import { getCurrentUserId } from '../auth'

// Replace the API with a fake so the session lookup never touches the network.
vi.mock('../api', () => ({
  api: {
    getCurrentUser: vi.fn(),
  },
}))

const mocked = vi.mocked(api)

describe('getCurrentUserId (real session adapter)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the authenticated user id from the session endpoint', async () => {
    mocked.getCurrentUser.mockResolvedValue({ userId: 'user-1' })

    await expect(getCurrentUserId()).resolves.toBe('user-1')
    expect(mocked.getCurrentUser).toHaveBeenCalledTimes(1)
  })

  it('returns null when there is no valid session (401)', async () => {
    mocked.getCurrentUser.mockRejectedValue(
      Object.assign(new Error('Invalid or expired session'), { status: 401 }),
    )

    await expect(getCurrentUserId()).resolves.toBeNull()
  })

  it('returns null when the API is unreachable', async () => {
    mocked.getCurrentUser.mockRejectedValue(new Error('Failed to fetch'))

    await expect(getCurrentUserId()).resolves.toBeNull()
  })
})
