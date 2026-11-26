import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api'
import { getCurrentUserId } from '../auth'
import AppNavbar from '../components/layout/AppNavbar.vue'

// The navbar resolves the signed-in user on mount; replace the session
// lookup and the logout request with fakes.
vi.mock('../api', () => ({
  api: {
    logout: vi.fn(),
  },
}))

vi.mock('../auth', () => ({
  getCurrentUserId: vi.fn(),
}))

const mocked = vi.mocked(api)
const mockedUserId = vi.mocked(getCurrentUserId)

async function mountNavbar() {
  const wrapper = mount(AppNavbar)
  await flushPromises()
  return wrapper
}

describe('AppNavbar', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedUserId.mockResolvedValue(null) // signed out by default
  })

  it('shows the CM6311 brand as a link to the app', async () => {
    const wrapper = await mountNavbar()

    const brand = wrapper.get('a[href="/"]')
    expect(brand.text()).toContain('CM6311')
  })

  it('renders a decorative geometric logo', async () => {
    const wrapper = await mountNavbar()

    expect(wrapper.find('a[href="/"] [aria-hidden="true"]').exists()).toBe(true)
  })

  it('only links to destinations that exist', async () => {
    const wrapper = await mountNavbar()

    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(['/', '/', '/settings', '/projects']) // brand + Home + Settings + Projects
  })

  it('renders a link for every destination that exists', async () => {
    const wrapper = await mountNavbar()

    const links = wrapper.findAll('ul li a').map((a) => ({
      label: a.text(),
      href: a.attributes('href'),
    }))
    expect(links).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Settings', href: '/settings' },
      { label: 'Projects', href: '/projects' },
    ])
  })

  it('hides Board until its destination exists', async () => {
    const wrapper = await mountNavbar()

    expect(wrapper.text()).not.toContain('Board')
  })

  it('never renders dead links for prepared destinations', async () => {
    const wrapper = await mountNavbar()

    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs.every((href) => href !== undefined && href !== '#' && href !== '')).toBe(true)
  })

  it('marks the current page link as active', async () => {
    const wrapper = await mountNavbar()

    // happy-dom's default location is http://localhost/, so Home is the current page
    const home = wrapper.findAll('a[href="/"]').find((a) => a.text() === 'Home')
    expect(home!.attributes('aria-current')).toBe('page')
  })

  it('opens and closes the mobile menu with the toggle button', async () => {
    const wrapper = await mountNavbar()

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    const menu = wrapper.get('#mobile-menu')
    expect(menu.findAll('a').map((a) => a.text())).toEqual(['Home', 'Settings', 'Projects'])

    await toggle.trigger('click')
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)
  })

  it('closes the mobile menu with the Escape key', async () => {
    const wrapper = await mountNavbar()

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    await toggle.trigger('click')
    expect(wrapper.find('#mobile-menu').exists()).toBe(true)

    await toggle.trigger('keyup', { key: 'Escape' })
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)
  })

  it('connects the toggle to the menu for screen readers', async () => {
    const wrapper = await mountNavbar()

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    expect(toggle.attributes('aria-controls')).toBe('mobile-menu')
  })

  it('hides the logout button while signed out', async () => {
    const wrapper = await mountNavbar()

    expect(wrapper.text()).not.toContain('Log out')
  })

  it('shows a logout button when a user is signed in', async () => {
    mockedUserId.mockResolvedValue('user-1')
    const wrapper = await mountNavbar()

    const buttons = wrapper.findAll('button').filter((b) => b.text() === 'Log out')
    expect(buttons.length).toBeGreaterThan(0)
  })

  it('logs the user out when the logout button is clicked', async () => {
    mockedUserId.mockResolvedValue('user-1')
    mocked.logout.mockResolvedValue({ message: 'Logout successful' })
    const wrapper = await mountNavbar()

    const logout = wrapper
      .findAll('button')
      .find((b) => b.text() === 'Log out')!
    await logout.trigger('click')
    await flushPromises()

    expect(mocked.logout).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).not.toContain('Log out') // signed-out state again
  })
})
