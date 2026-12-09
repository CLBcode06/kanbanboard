import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const alice = {
  id: 'user-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  createdAt: '2026-11-01 10:00:00',
  isSuperAdmin: false,
}

// stores/auth.ts reads localStorage when the module first loads, so each
// scenario imports a fresh copy of the module to control that moment.
async function loadAuthStore() {
  vi.resetModules()
  return await import('../stores/auth')
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
})

describe('auth store', () => {
  it('starts signed out when nothing is stored', async () => {
    const { currentUser, sessionToken } = await loadAuthStore()

    expect(currentUser.value).toBeNull()
    expect(sessionToken.value).toBeNull()
  })

  it('restores the saved user and token when the module loads', async () => {
    localStorage.setItem('currentUser', JSON.stringify(alice))
    localStorage.setItem('sessionToken', 'stored-token')

    const { currentUser, sessionToken } = await loadAuthStore()

    expect(currentUser.value).toEqual(alice)
    expect(sessionToken.value).toBe('stored-token')
  })

  it('setAuth updates the refs and persists both values', async () => {
    const { currentUser, sessionToken, setAuth } = await loadAuthStore()

    setAuth(alice, 'fresh-token')

    expect(currentUser.value).toEqual(alice)
    expect(sessionToken.value).toBe('fresh-token')
    expect(JSON.parse(localStorage.getItem('currentUser')!)).toEqual(alice)
    expect(localStorage.getItem('sessionToken')).toBe('fresh-token')
  })

  it('clearAuth removes the user, the token and the stored values', async () => {
    const { currentUser, sessionToken, setAuth, clearAuth } = await loadAuthStore()
    setAuth(alice, 'fresh-token')

    clearAuth()

    expect(currentUser.value).toBeNull()
    expect(sessionToken.value).toBeNull()
    expect(localStorage.getItem('currentUser')).toBeNull()
    expect(localStorage.getItem('sessionToken')).toBeNull()
  })
})
