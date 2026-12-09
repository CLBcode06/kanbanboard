import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import Login from '../views/Login.vue'
import { api } from '../api'
import { is } from 'drizzle-orm'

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
  isSuperAdmin: false,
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
  const wrapper = mount(Login, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

async function fillAndSubmit(wrapper: Awaited<ReturnType<typeof mountLogin>>['wrapper']) {
  await wrapper.find('#login-email').setValue('ada@example.com')
  await wrapper.find('#login-password').setValue('pw-ada')
  await wrapper.find('form').trigger('submit.prevent')
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  document.body.innerHTML = ''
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

  it('shows success feedback, clears the password and disables the button while logging in', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(api.login).mockResolvedValue({ token: 'token-123', user: aliceUser })
      const { wrapper, router } = await mountLogin()

      await fillAndSubmit(wrapper)
      await flushPromises()

      expect(wrapper.text()).toContain('Login successful! Redirecting...')
      expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('')
      const button = wrapper.get('button[type="submit"]')
      expect(button.text()).toBe('Logging in...')
      expect(button.attributes('disabled')).toBeDefined()
      expect(router.currentRoute.value.path).toBe('/login')

      await vi.advanceTimersByTimeAsync(1000)
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/projects')
    } finally {
      vi.useRealTimers()
    }
  })

  it('trims whitespace and lower-cases the email before submitting', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(api.login).mockResolvedValue({ token: 'token-123', user: aliceUser })
      const { wrapper } = await mountLogin()

      await wrapper.find('#login-email').setValue('  ADA@Example.COM ')
      await wrapper.find('#login-password').setValue('pw-ada')
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      expect(api.login).toHaveBeenCalledWith({
        email: 'ada@example.com',
        password: 'pw-ada',
      })

      await vi.advanceTimersByTimeAsync(1000)
      await flushPromises()
    } finally {
      vi.useRealTimers()
    }
  })

  it('prevents duplicate submissions while a login is in flight', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(api.login).mockResolvedValue({ token: 'token-123', user: aliceUser })
      const { wrapper } = await mountLogin()

      await fillAndSubmit(wrapper)
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      expect(api.login).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(1000)
      await flushPromises()
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows a generic message when the API rejects with a non-Error value', async () => {
    vi.mocked(api.login).mockRejectedValue('boom')
    const { wrapper } = await mountLogin()

    await fillAndSubmit(wrapper)
    await flushPromises()

    expect(wrapper.text()).toContain('Something went wrong. Please try again.')
  })

  it('shows field errors, focuses the first invalid input and skips the API when empty', async () => {
    const { wrapper, router } = await mountLogin()

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter your email address or username.')    
    expect(wrapper.text()).toContain('Please enter your password.')
    expect(api.login).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(wrapper.find('#login-email').element)
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('rejects an invalid email format', async () => {
    const { wrapper } = await mountLogin()

    await wrapper.find('#login-email').setValue('not-an-email')
    await wrapper.find('#login-password').setValue('pw-ada')
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter a valid email address or username.')
    expect(api.login).not.toHaveBeenCalled()
  })

  it('rejects a missing password', async () => {
    const { wrapper } = await mountLogin()

    await wrapper.find('#login-email').setValue('ada@example.com')
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter your password.')
    expect(api.login).not.toHaveBeenCalled()
  })

  it('clears the previous error when the form is resubmitted', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(api.login).mockRejectedValueOnce(new Error('Invalid email or password'))
      const { wrapper } = await mountLogin()

      await fillAndSubmit(wrapper)
      await flushPromises()
      expect(wrapper.text()).toContain('Invalid email or password')

      vi.mocked(api.login).mockResolvedValueOnce({ token: 'token-123', user: aliceUser })
      await wrapper.find('#login-password').setValue('pw-fixed')
      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      expect(wrapper.text()).not.toContain('Invalid email or password')

      await vi.advanceTimersByTimeAsync(1000)
      await flushPromises()
    } finally {
      vi.useRealTimers()
    }
  })

  it('toggles password visibility', async () => {
    const { wrapper } = await mountLogin()

    const input = wrapper.get('#login-password')
    const toggle = wrapper.get('button.toggle-password')
    expect((input.element as HTMLInputElement).type).toBe('password')
    expect(toggle.text()).toBe('Show')

    await toggle.trigger('click')
    expect((input.element as HTMLInputElement).type).toBe('text')
    expect(toggle.text()).toBe('Hide')

    await toggle.trigger('click')
    expect((input.element as HTMLInputElement).type).toBe('password')
    expect(toggle.text()).toBe('Show')
  })
})
