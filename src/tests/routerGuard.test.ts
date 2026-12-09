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
  it('redirects unauthenticated users away from Teams', async () => {
    await router.push('/teams')

    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('protects individual project boards and team pages', async () => {
    await router.push('/project/some-id')
    expect(router.currentRoute.value.path).toBe('/login')

    await router.push('/teams/some-team')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('lets authenticated users reach protected pages', async () => {
    sessionToken.value = 'token-abc'

    await router.push('/teams')

    expect(router.currentRoute.value.path).toBe('/teams')
  })

  it('keeps Projects and Settings accessible without a session', async () => {
    await router.push('/projects')
    expect(router.currentRoute.value.path).toBe('/projects')

    await router.push('/settings')
    expect(router.currentRoute.value.path).toBe('/settings')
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

  it('lets unauthenticated visitors land on Projects from the root', async () => {
    await router.push('/')

    expect(router.currentRoute.value.path).toBe('/projects')
  })

  it('redirects the legacy /home route to Projects', async () => {
    await router.push('/home')

    expect(router.currentRoute.value.path).toBe('/projects')
  })

  it('lets authenticated users open project boards and team pages', async () => {
    sessionToken.value = 'token-abc'

    await router.push('/project/some-id')
    expect(router.currentRoute.value.path).toBe('/project/some-id')

    await router.push('/teams/some-team')
    expect(router.currentRoute.value.path).toBe('/teams/some-team')
  })

  it('does not redirect authenticated users away from public pages', async () => {
    sessionToken.value = 'token-abc'

    await router.push('/login')
    expect(router.currentRoute.value.path).toBe('/login')

    await router.push('/settings')
    expect(router.currentRoute.value.path).toBe('/settings')

    await router.push('/projects')
    expect(router.currentRoute.value.path).toBe('/projects')
  })

  it('keeps Terms and Privacy public with and without a session', async () => {
    await router.push('/terms')
    expect(router.currentRoute.value.path).toBe('/terms')

    await router.push('/privacy')
    expect(router.currentRoute.value.path).toBe('/privacy')

    sessionToken.value = 'token-abc'
    await router.push('/privacy')
    expect(router.currentRoute.value.path).toBe('/privacy')
  })
})
