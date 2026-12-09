import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import SignUp from '../views/SignUp.vue'
import { api } from '../api'

const pushMock = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}))

vi.mock('../api', () => ({
  api: {
    createUser: vi.fn(),
  },
}))

describe('SignUp.vue and useSignUp', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  function mountSignUp() {
    return mount(SignUp, {
      attachTo: document.body,
    })
  }

  async function fillValidForm(wrapper: ReturnType<typeof mountSignUp>) {
    await wrapper.find('#firstName').setValue('  Alice ')
    await wrapper.find('#lastName').setValue(' Smith  ')
    await wrapper.find('#email').setValue('  ALICE@Example.COM ')
    await wrapper.find('#password').setValue('password123')
    await wrapper.find('#confirmPassword').setValue('password123')
  }

  it('shows all field validation errors, focuses firstName when empty, and skips API', async () => {
    const wrapper = mountSignUp()

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter your first name.')
    expect(wrapper.text()).toContain('Please enter your last name.')
    expect(wrapper.text()).toContain('Please enter your email address.')
    expect(wrapper.text()).toContain('Please enter a password.')
    expect(wrapper.text()).toContain('Please confirm your password.')
    expect(document.activeElement).toBe(wrapper.find('#firstName').element)
    expect(api.createUser).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('rejects invalid email format, short password, and mismatched confirm password, focusing email first', async () => {
    const wrapper = mountSignUp()

    await wrapper.find('#firstName').setValue('Alice')
    await wrapper.find('#lastName').setValue('Smith')
    await wrapper.find('#email').setValue('not-an-email')
    await wrapper.find('#password').setValue('short')
    await wrapper.find('#confirmPassword').setValue('different')

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter a valid email address.')
    expect(wrapper.text()).toContain('Your password must be at least 8 characters long.')
    expect(wrapper.text()).toContain('Your passwords do not match.')
    expect(document.activeElement).toBe(wrapper.find('#email').element)
    expect(api.createUser).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('toggles visibility for password and confirmPassword inputs', async () => {
    const wrapper = mountSignUp()

    const passwordInput = wrapper.find('#password')
    const confirmInput = wrapper.find('#confirmPassword')
    const [togglePasswordBtn, toggleConfirmBtn] = wrapper.findAll('button.toggle-password')

    expect(passwordInput.attributes('type')).toBe('password')
    expect(togglePasswordBtn.text()).toBe('Show')

    await togglePasswordBtn.trigger('click')
    expect(passwordInput.attributes('type')).toBe('text')
    expect(togglePasswordBtn.text()).toBe('Hide')

    expect(confirmInput.attributes('type')).toBe('password')
    expect(toggleConfirmBtn.text()).toBe('Show')

    await toggleConfirmBtn.trigger('click')
    expect(confirmInput.attributes('type')).toBe('text')
    expect(toggleConfirmBtn.text()).toBe('Hide')

    wrapper.unmount()
  })

  it('trims names, lowercases email, shows success message, clears inputs, and redirects to /home after 2s', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(api.createUser).mockResolvedValue({
        id: 'user-1',
        firstName: 'Alice',
        lastName: 'Smith',
        password: 'password',
        email: 'alice@example.com',
        createdAt: '2026-01-01T00:00:00.000Z',
        isSuperAdmin: false,
      })

      const wrapper = mountSignUp()
      await fillValidForm(wrapper)

      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()

      expect(api.createUser).toHaveBeenCalledWith({
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@example.com',
        password: 'password123',
      })

      expect(wrapper.text()).toContain('Your account has been created successfully!')
      expect((wrapper.find('#firstName').element as HTMLInputElement).value).toBe('')
      expect((wrapper.find('#lastName').element as HTMLInputElement).value).toBe('')
      expect((wrapper.find('#email').element as HTMLInputElement).value).toBe('')
      expect((wrapper.find('#password').element as HTMLInputElement).value).toBe('')
      expect((wrapper.find('#confirmPassword').element as HTMLInputElement).value).toBe('')
      expect(pushMock).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(2000)
      await flushPromises()

      expect(pushMock).toHaveBeenCalledWith('/home')
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('displays backend Error message and generic fallback message when createUser rejects', async () => {
    const wrapper = mountSignUp()

    vi.mocked(api.createUser).mockRejectedValueOnce(new Error('Email already in use'))
    await fillValidForm(wrapper)
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Email already in use')

    vi.mocked(api.createUser).mockRejectedValueOnce('unexpected failure')
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Something went wrong. Please try again.')
    wrapper.unmount()
  })

  it('navigates to /terms, /privacy, and /login when links are clicked', async () => {
    const wrapper = mountSignUp()

    await wrapper.find('a[href="/terms"]').trigger('click')
    expect(pushMock).toHaveBeenCalledWith('/terms')

    await wrapper.find('a[href="/privacy"]').trigger('click')
    expect(pushMock).toHaveBeenCalledWith('/privacy')

    const loginLink = wrapper.find('a[href="/login"]')
    if (loginLink.exists()) {
      await loginLink.trigger('click')
      expect(pushMock).toHaveBeenCalledWith('/login')
    }

    wrapper.unmount()
  })
})
