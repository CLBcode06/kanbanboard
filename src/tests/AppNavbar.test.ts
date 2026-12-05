import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import AppNavbar from '../components/layout/AppNavbar.vue'
import { api } from '../api'
import { currentUser } from '../stores/auth'

vi.mock('../api', () => ({
  api: {
    logout: vi.fn(),
  },
}))

const alice = {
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
      { path: '/login', component: { template: '<div>Login page</div>' } },
      { path: '/projects', component: { template: '<div>Projects page</div>' } },
    ],
  })
}

function mountNavbar() {
  const router = makeRouter()
  const wrapper = mount(AppNavbar, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

const desktopMenuId = 'logout-menu-desktop'
const mobileMenuId = 'logout-menu-mobile'

function desktopTrigger(wrapper: ReturnType<typeof mountNavbar>['wrapper']) {
  return wrapper.get(`button[aria-controls="${desktopMenuId}"]`)
}

function desktopMenu(wrapper: ReturnType<typeof mountNavbar>['wrapper']) {
  return wrapper.get(`#${desktopMenuId}`)
}

function redOption(wrapper: ReturnType<typeof mountNavbar>['wrapper']) {
  return wrapper.get(`#${desktopMenuId} button[role="menuitem"]`)
}

function setLoggedIn() {
  currentUser.value = alice
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.logout).mockResolvedValue(undefined)
  localStorage.clear()
  currentUser.value = null
})

afterEach(() => {
  document.body.innerHTML = ''
  window.history.pushState({}, '', '/')
  localStorage.clear()
  currentUser.value = null
})

describe('AppNavbar', () => {
  it('shows the CM6311 brand as a link to the app', () => {
    const { wrapper } = mountNavbar()

    const brand = wrapper.get('a[href="/"]')
    expect(brand.text()).toContain('CM6311')
  })

  it('links the brand to Projects for authenticated users', () => {
    setLoggedIn()

    const { wrapper } = mountNavbar()

    const brand = wrapper.findAll('a[href="/projects"]').find((a) => a.text().includes('CM6311'))
    expect(brand).toBeDefined()
  })

  it('renders a decorative geometric logo', () => {
    const { wrapper } = mountNavbar()

    expect(wrapper.find('a[href="/"] [aria-hidden="true"]').exists()).toBe(true)
  })

  it('logged out: shows Projects, Settings and a blue Log In button', () => {
    const { wrapper } = mountNavbar()

    const links = wrapper.findAll('ul li a').map((a) => ({
      label: a.text(),
      href: a.attributes('href'),
    }))
    expect(links).toEqual([
      { label: 'Projects', href: '/projects' },
      { label: 'Settings', href: '/settings' },
    ])

    expect(wrapper.text()).not.toContain('Teams')
    expect(wrapper.find(`button[aria-controls="${desktopMenuId}"]`).exists()).toBe(false)

    const loginLink = wrapper.get('a[href="/login"]')
    expect(loginLink.text()).toContain('Log In')
    expect(loginLink.classes()).toContain('bg-blue-600')
  })

  it('logged in: shows Projects, Settings, Teams and Log Out, and hides Log In', () => {
    setLoggedIn()

    const { wrapper } = mountNavbar()

    const links = wrapper.findAll('ul li a').map((a) => ({
      label: a.text(),
      href: a.attributes('href'),
    }))
    expect(links).toEqual([
      { label: 'Projects', href: '/projects' },
      { label: 'Settings', href: '/settings' },
      { label: 'Teams', href: '/teams' },
    ])

    expect(wrapper.text()).not.toContain('Log In')
    expect(wrapper.find(`button[aria-controls="${desktopMenuId}"]`).exists()).toBe(true)
  })

  it('no longer shows Home or Board anywhere', () => {
    const { wrapper } = mountNavbar()

    expect(wrapper.text()).not.toContain('Home')
    expect(wrapper.text()).not.toContain('Board')
  })

  it('never renders dead links', () => {
    const { wrapper } = mountNavbar()

    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs.every((href) => href !== undefined && href !== '#' && href !== '')).toBe(true)
  })

  it('marks the current page link as active', () => {
    window.history.pushState({}, '', '/projects')

    const { wrapper } = mountNavbar()

    const projects = wrapper.findAll('a').find((a) => a.text() === 'Projects')
    expect(projects!.attributes('aria-current')).toBe('page')
  })

  it('reactively updates when the user logs in and out', async () => {
    const { wrapper } = mountNavbar()

    // Logged out: Log In visible, Teams and Log Out hidden.
    expect(wrapper.find('a[href="/login"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Teams')

    // Log in: the Navbar swaps to Teams + Log Out without a remount.
    setLoggedIn()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a[href="/login"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Teams')
    expect(wrapper.find(`button[aria-controls="${desktopMenuId}"]`).exists()).toBe(true)

    // Log out again: back to the Log In button.
    currentUser.value = null
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a[href="/login"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Teams')
    expect(wrapper.find(`button[aria-controls="${desktopMenuId}"]`).exists()).toBe(false)
  })

  it('renders a Log Out button that does not log out when clicked', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    const trigger = desktopTrigger(wrapper)
    expect(trigger.text()).toContain('Log Out')
    expect(trigger.attributes('aria-haspopup')).toBe('menu')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(false)

    await trigger.trigger('click')

    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(desktopMenu(wrapper).attributes('role')).toBe('menu')
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('shows a red Log Out confirmation option in the dropdown', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')

    const option = redOption(wrapper)
    expect(option.text()).toContain('Log Out')
    expect(option.classes()).toContain('bg-red-600')
  })

  it('moves focus to the red option when the dropdown opens', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await flushPromises()

    expect(document.activeElement).toBe(redOption(wrapper).element)
  })

  it('closes the dropdown when clicking outside', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(true)

    document.body.click()
    await flushPromises()

    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(false)
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('closes the dropdown with the Escape key and returns focus to the button', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await desktopMenu(wrapper).trigger('keydown', { key: 'Escape' })
    await flushPromises()

    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(false)
    expect(document.activeElement).toBe(desktopTrigger(wrapper).element)
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('confirmed logout calls the API, clears the session and lands on Login', async () => {
    setLoggedIn()
    localStorage.setItem('sessionToken', 'token-abc')
    localStorage.setItem('currentUser', JSON.stringify({ id: 'u1' }))
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await redOption(wrapper).trigger('click')
    await flushPromises()

    expect(api.logout).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('sessionToken')).toBeNull()
    expect(localStorage.getItem('currentUser')).toBeNull()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(false)
  })

  it('keeps the dropdown open and shows the error when logout fails', async () => {
    setLoggedIn()
    vi.mocked(api.logout).mockRejectedValueOnce(new Error('Network unavailable'))
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await redOption(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(true)
    expect(wrapper.get(`#${desktopMenuId} [role="alert"]`).text()).toContain(
      'Network unavailable',
    )
    expect(router.currentRoute.value.path).not.toBe('/login')
  })

  it('disables the red option and prevents repeated requests while logging out', async () => {
    setLoggedIn()
    let finishLogout!: () => void
    vi.mocked(api.logout).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishLogout = resolve
        }),
    )
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await redOption(wrapper).trigger('click')
    await flushPromises()

    expect(redOption(wrapper).attributes('disabled')).toBeDefined()

    await redOption(wrapper).trigger('click')
    await flushPromises()
    expect(api.logout).toHaveBeenCalledTimes(1)

    finishLogout()
    await flushPromises()
    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(false)
    expect(currentUser.value).toBeNull()
  })

  it('opens and closes the mobile menu with the toggle button', async () => {
    const { wrapper } = mountNavbar()

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    const menu = wrapper.get('#mobile-menu')
    // Logged out: Projects, Settings and the Log In link.
    expect(menu.findAll('a').map((a) => a.text())).toEqual([
      'Projects',
      'Settings',
      'Log In',
    ])

    await toggle.trigger('click')
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)
  })

  it('logged in: the mobile menu includes Teams and Log Out instead of Log In', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await wrapper.get('button[aria-label="Toggle navigation menu"]').trigger('click')

    const menu = wrapper.get('#mobile-menu')
    expect(menu.findAll('a').map((a) => a.text())).toEqual([
      'Projects',
      'Settings',
      'Teams',
    ])
    expect(menu.text()).not.toContain('Log In')
    expect(wrapper.get(`button[aria-controls="${mobileMenuId}"]`).text()).toContain('Log Out')
  })

  it('closes the mobile menu with the Escape key', async () => {
    const { wrapper } = mountNavbar()

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    await toggle.trigger('click')
    expect(wrapper.find('#mobile-menu').exists()).toBe(true)

    await toggle.trigger('keyup', { key: 'Escape' })
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)
  })

  it('connects the toggle to the menu for screen readers', () => {
    const { wrapper } = mountNavbar()

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    expect(toggle.attributes('aria-controls')).toBe('mobile-menu')
  })

  it('clicking the Log Out trigger again closes the dropdown and keeps the session', async () => {
    setLoggedIn()
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(true)

    await desktopTrigger(wrapper).trigger('click')

    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(false)
    expect(api.logout).not.toHaveBeenCalled()
    expect(currentUser.value).toEqual(alice)
    expect(router.currentRoute.value.path).not.toBe('/login')
  })

  it('closes the dropdown when Escape is pressed on the trigger', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(true)

    await desktopTrigger(wrapper).trigger('keydown', { key: 'Escape' })

    expect(wrapper.find(`#${desktopMenuId}`).exists()).toBe(false)
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('cancelling logout leaves the stored session intact', async () => {
    setLoggedIn()
    localStorage.setItem('sessionToken', 'token-abc')
    localStorage.setItem('currentUser', JSON.stringify({ id: 'u1' }))
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    document.body.click()
    await flushPromises()

    expect(api.logout).not.toHaveBeenCalled()
    expect(localStorage.getItem('sessionToken')).toBe('token-abc')
    expect(localStorage.getItem('currentUser')).toBe(JSON.stringify({ id: 'u1' }))
    expect(currentUser.value).toEqual(alice)
  })

  it('shows a fallback message when logout rejects with a non-Error value', async () => {
    setLoggedIn()
    vi.mocked(api.logout).mockRejectedValueOnce('network down')
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await redOption(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.get(`#${desktopMenuId} [role="alert"]`).text()).toContain(
      'Failed to log out. Please try again.',
    )
    expect(router.currentRoute.value.path).not.toBe('/login')
  })
})
