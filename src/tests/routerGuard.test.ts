import { beforeEach, describe, expect, it } from 'vitest'
import router from '../router'
import { sessionToken } from '../stores/auth'

// Reset to a public page with no session before each test so the guard's
// behaviour is observed from a known state.
beforeEach(async () => {
  sessionToken.value = null
  await router.push('/login')
})

describe('router authentication guard', () => {
  it('redirects unauthenticated users away from protected pages', async () => {
    await router.push('/projects')

    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('protects the board, settings and teams pages', async () => {
    await router.push('/project/some-id')
    expect(router.currentRoute.value.path).toBe('/login')

    await router.push('/settings')
    expect(router.currentRoute.value.path).toBe('/login')

    await router.push('/teams')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('lets authenticated users reach protected pages', async () => {
    sessionToken.value = 'token-abc'

    await router.push('/projects')

    expect(router.currentRoute.value.path).toBe('/projects')
  })

  it('keeps public pages accessible without a session', async () => {
    await router.push('/signUp')
    expect(router.currentRoute.value.path).toBe('/signUp')

    await router.push('/login')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('redirects the root to Projects for authenticated users', async () => {
    sessionToken.value = 'token-abc'

    await router.push('/')

    expect(router.currentRoute.value.path).toBe('/projects')
  })

  it('sends unauthenticated visitors from the root to Login', async () => {
    await router.push('/')

    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('redirects the legacy /home route to Projects', async () => {
    sessionToken.value = 'token-abc'

    await router.push('/home')

    expect(router.currentRoute.value.path).toBe('/projects')
  })
})
