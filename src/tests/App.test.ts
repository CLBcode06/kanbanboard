
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from '../App.vue'
import { api } from '../api'

vi.mock('../api', () => ({
  api: {
    getUsers: vi.fn(),
    createUser: vi.fn(),
    deleteUser: vi.fn(),
    createPost: vi.fn(),
    setPublished: vi.fn(),
    deletePost: vi.fn(),
  },
}))

const mocked = vi.mocked(api)

async function mountApp(path = '/') {
  window.history.replaceState({}, '', path)

  const wrapper = mount(App)
  await flushPromises()

  return wrapper
}

beforeEach(() => {
  vi.resetAllMocks()
  window.history.replaceState({}, '', '/')
})

describe('sign-up page', () => {
  it('displays the sign-up form when opening the home page', async () => {
    const wrapper = await mountApp('/')

    expect(wrapper.text()).toContain('Sign Up')
    expect(wrapper.text()).toContain('First name')
    expect(wrapper.text()).toContain('Last name')
    expect(wrapper.text()).toContain('Email address')
    expect(wrapper.text()).toContain('Password')
    expect(wrapper.text()).toContain('Confirm password')
  })

  it('does not submit when required fields are empty', async () => {
    const wrapper = await mountApp()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter your first name.')
    expect(wrapper.text()).toContain('Please enter your last name.')
    expect(wrapper.text()).toContain('Please enter your email address.')
    expect(wrapper.text()).toContain('Please enter a password.')
    expect(wrapper.text()).toContain('Please confirm your password.')

    expect(mocked.createUser).not.toHaveBeenCalled()
  })

  it('rejects an invalid email address', async () => {
    const wrapper = await mountApp()

    await wrapper.find('#firstName').setValue('Ada')
    await wrapper.find('#lastName').setValue('Lovelace')
    await wrapper.find('#email').setValue('not-an-email')
    await wrapper.find('#password').setValue('password123')
    await wrapper.find('#confirmPassword').setValue('password123')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter a valid email address.')
    expect(mocked.createUser).not.toHaveBeenCalled()
  })

  it('rejects passwords shorter than eight characters', async () => {
    const wrapper = await mountApp()

    await wrapper.find('#firstName').setValue('Ada')
    await wrapper.find('#lastName').setValue('Lovelace')
    await wrapper.find('#email').setValue('ada@example.com')
    await wrapper.find('#password').setValue('short')
    await wrapper.find('#confirmPassword').setValue('short')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain(
        'Your password must be at least 8 characters long.',
    )
    expect(mocked.createUser).not.toHaveBeenCalled()
  })

  it('rejects passwords that do not match', async () => {
    const wrapper = await mountApp()

    await wrapper.find('#firstName').setValue('Ada')
    await wrapper.find('#lastName').setValue('Lovelace')
    await wrapper.find('#email').setValue('ada@example.com')
    await wrapper.find('#password').setValue('password123')
    await wrapper.find('#confirmPassword').setValue('different123')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Your passwords do not match.')
    expect(mocked.createUser).not.toHaveBeenCalled()
  })

  it('sends the correct user details to the API', async () => {
    mocked.createUser.mockResolvedValue({} as Awaited<
        ReturnType<typeof api.createUser>
    >)

    const wrapper = await mountApp()

    await wrapper.find('#firstName').setValue('Ada')
    await wrapper.find('#lastName').setValue('Lovelace')
    await wrapper.find('#email').setValue('ada@example.com')
    await wrapper.find('#password').setValue('password123')
    await wrapper.find('#confirmPassword').setValue('password123')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mocked.createUser).toHaveBeenCalledWith({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      password: 'password123',
    })
  })

  it('clears the form and displays success after registration', async () => {
    mocked.createUser.mockResolvedValue({} as Awaited<
        ReturnType<typeof api.createUser>
    >)

    const wrapper = await mountApp()

    await wrapper.find('#firstName').setValue('Ada')
    await wrapper.find('#lastName').setValue('Lovelace')
    await wrapper.find('#email').setValue('ada@example.com')
    await wrapper.find('#password').setValue('password123')
    await wrapper.find('#confirmPassword').setValue('password123')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain(
        'Your account has been created successfully!',
    )

    expect((wrapper.find('#firstName').element as HTMLInputElement).value).toBe('')
    expect((wrapper.find('#lastName').element as HTMLInputElement).value).toBe('')
    expect((wrapper.find('#email').element as HTMLInputElement).value).toBe('')
    expect((wrapper.find('#password').element as HTMLInputElement).value).toBe('')
    expect(
        (wrapper.find('#confirmPassword').element as HTMLInputElement).value,
    ).toBe('')
  })

  it('displays the API error and preserves entered details', async () => {
    mocked.createUser.mockRejectedValue(
        new Error('That email is already in use'),
    )

    const wrapper = await mountApp()

    await wrapper.find('#firstName').setValue('Ada')
    await wrapper.find('#lastName').setValue('Lovelace')
    await wrapper.find('#email').setValue('ada@example.com')
    await wrapper.find('#password').setValue('password123')
    await wrapper.find('#confirmPassword').setValue('password123')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('That email is already in use')

    expect(
        (wrapper.find('#email').element as HTMLInputElement).value,
    ).toBe('ada@example.com')
  })

  it('toggles password visibility', async () => {
    const wrapper = await mountApp()

    const password = wrapper.find('#password')
    expect(password.attributes('type')).toBe('password')

    await wrapper.find('button[aria-label="Show password"]').trigger('click')

    expect(password.attributes('type')).toBe('text')
  })

  it('toggles confirm password visibility', async () => {
    const wrapper = await mountApp()

    const password = wrapper.find('#confirmPassword')
    expect(password.attributes('type')).toBe('password')

    await wrapper
        .find('button[aria-label="Show confirm password"]')
        .trigger('click')

    expect(password.attributes('type')).toBe('text')
  })
})

describe('page navigation', () => {
  it('navigates from sign-up to Terms of Service', async () => {
    const wrapper = await mountApp('/')

    await wrapper.find('a[href="/terms"]').trigger('click')
    await flushPromises()

    expect(window.location.pathname).toBe('/terms')
    expect(wrapper.text()).not.toContain('Create an account to get started.')
  })

  it('navigates from sign-up to Privacy Policy', async () => {
    const wrapper = await mountApp('/')

    await wrapper.find('a[href="/privacy"]').trigger('click')
    await flushPromises()

    expect(window.location.pathname).toBe('/privacy')
    expect(wrapper.text()).not.toContain('Create an account to get started.')
  })

  it('opens Terms of Service directly from its URL', async () => {
    const wrapper = await mountApp('/terms')

    expect(wrapper.text()).not.toContain('Create an account to get started.')
  })

  it('opens Privacy Policy directly from its URL', async () => {
    const wrapper = await mountApp('/privacy')

    expect(wrapper.text()).not.toContain('Create an account to get started.')
  })

  it('returns to the sign-up page when browser back is used', async () => {
    const wrapper = await mountApp('/')

    await wrapper.find('a[href="/terms"]').trigger('click')
    await flushPromises()

    window.history.back()
    window.dispatchEvent(new PopStateEvent('popstate'))
    await flushPromises()

    expect(wrapper.text()).toContain('Create an account to get started.')
  })
})
