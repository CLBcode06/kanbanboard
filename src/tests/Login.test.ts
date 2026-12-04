import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import Login from '../views/Login.vue'
import { api } from '../api'

vi.mock('../api', () => ({
  api: {
    login: vi.fn(),
  },
}))

const aliceUser = {
  id: 'user-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  createdAt: '2026-11-01 10:00:00',
}

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', component: Login },
      { path: '/projects', component: { template: '<div>Projects page</div>' } },
    ],
  })
}

async function mountLogin() {
  const router = makeRouter()
  await router.push('/login')
  await router.isReady()
  const wrapper = mount(Login, { global: { plugins: [router] } })
  return { wrapper, router }
}

async function fillAndSubmit(wrapper: ReturnType<typeof mountLogin>['wrapper']) {
  await wrapper.find('#login-email').setValue('ada@example.com')
  await wrapper.find('#login-password').setValue('pw-ada')
  await wrapper.find('form').trigger('submit.prevent')
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Login', () => {
  it('redirects to Projects after a successful login', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(api.login).mockResolvedValue({ token: 'token-123', user: aliceUser })
      const { wrapper, router } = await mountLogin()

      await fillAndSubmit(wrapper)
      await flushPromises()
      await vi.advanceTimersByTimeAsync(1000)
      await flushPromises()

      expect(api.login).toHaveBeenCalledWith({
        email: 'ada@example.com',
        password: 'pw-ada',
      })
      expect(router.currentRoute.value.path).toBe('/projects')
    } finally {
      vi.useRealTimers()
    }
  })

  it('stays on the Login page and shows the error when login fails', async () => {
    vi.mocked(api.login).mockRejectedValue(new Error('Invalid email or password'))
    const { wrapper, router } = await mountLogin()

    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.text()).toContain('Invalid email or password')
    expect(router.currentRoute.value.path).toBe('/login')
  })
})
