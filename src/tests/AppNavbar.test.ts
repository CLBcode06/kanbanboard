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
  isSuperAdmin: false,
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

const dialogId = 'logout-confirmation-dialog'

/** The desktop Log Out trigger (the first navbar trigger). */
function desktopTrigger(wrapper: ReturnType<typeof mountNavbar>['wrapper']) {
  return wrapper.findAll(`button[aria-controls="${dialogId}"]`)[0]
}

function dialog(wrapper: ReturnType<typeof mountNavbar>['wrapper']) {
  return wrapper.get(`#${dialogId}`)
}

function dialogButton(wrapper: ReturnType<typeof mountNavbar>['wrapper'], text: string) {
  const button = dialog(wrapper).findAll('button').find((b) => b.text() === text)
  expect(button, `dialog button "${text}" should exist`).toBeDefined()
  return button!
}

function setLoggedIn() {
  currentUser.value = alice
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.logout).mockResolvedValue(undefined)
  localStorage.clear()
  currentUser.value = null

  // Ensure native <dialog> methods work in Vitest's DOM environment
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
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

  it('logged out: shows Projects, Settings and a brand-orange Log In button', () => {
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
    expect(wrapper.find(`button[aria-controls="${dialogId}"]`).exists()).toBe(false)

    const loginLink = wrapper.get('a[href="/login"]')
    expect(loginLink.text()).toContain('Log In')
    expect(loginLink.classes()).toContain('bg-brand')
    expect(loginLink.classes()).toContain('hover:bg-brand-hover')
    expect(loginLink.classes()).toContain('text-white')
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
    expect(wrapper.find(`button[aria-controls="${dialogId}"]`).exists()).toBe(true)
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
    expect(wrapper.find(`button[aria-controls="${dialogId}"]`).exists()).toBe(true)

    // Log out again: back to the Log In button.
    currentUser.value = null
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a[href="/login"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Teams')
    expect(wrapper.find(`button[aria-controls="${dialogId}"]`).exists()).toBe(false)
  })

  it('renders a Log Out button that opens the confirmation dialog without logging out', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    const trigger = desktopTrigger(wrapper)
    expect(trigger.text()).toContain('Log Out')
    expect(trigger.attributes('aria-haspopup')).toBe('dialog')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(trigger.classes()).toContain('bg-brand')
    expect(trigger.classes()).toContain('hover:bg-brand-hover')
    expect(trigger.classes()).toContain('text-white')
    expect(dialog(wrapper).attributes('open')).toBeUndefined()

    await trigger.trigger('click')

    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(dialog(wrapper).attributes('open')).toBeDefined()
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('shows the confirmation message and a brand-orange Log Out button', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')

    expect(dialog(wrapper).text()).toContain('Confirm Log Out')
    expect(dialog(wrapper).text()).toContain('Are you sure you want to log out?')

    const confirm = dialogButton(wrapper, 'Log Out')
    expect(confirm.classes()).toContain('bg-brand')
    expect(confirm.classes()).toContain('hover:bg-brand-hover')
    expect(confirm.classes()).toContain('text-white')
  })

  it('moves focus to the Cancel button when the dialog opens', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await flushPromises()

    expect(document.activeElement).toBe(dialogButton(wrapper, 'Cancel').element)
  })

  it('Cancel closes the dialog without ending the session', async () => {
    setLoggedIn()
    localStorage.setItem('sessionToken', 'token-abc')
    localStorage.setItem('currentUser', JSON.stringify({ id: 'u1' }))
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await dialogButton(wrapper, 'Cancel').trigger('click')
    await flushPromises()

    expect(dialog(wrapper).attributes('open')).toBeUndefined()
    expect(api.logout).not.toHaveBeenCalled()
    expect(localStorage.getItem('sessionToken')).toBe('token-abc')
    expect(localStorage.getItem('currentUser')).toBe(JSON.stringify({ id: 'u1' }))
    expect(currentUser.value).toEqual(alice)
    expect(router.currentRoute.value.path).not.toBe('/login')
  })

  it('the close icon dismisses the dialog without logging out', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await dialog(wrapper).get('button[aria-label="Close"]').trigger('click')
    await flushPromises()

    expect(dialog(wrapper).attributes('open')).toBeUndefined()
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('clicking the backdrop dismisses the dialog without logging out', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    expect(dialog(wrapper).attributes('open')).toBeDefined()

    // A click on the dialog element itself is the backdrop click.
    await dialog(wrapper).trigger('click')
    await flushPromises()

    expect(dialog(wrapper).attributes('open')).toBeUndefined()
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('Escape dismisses the dialog without logging out', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    expect(dialog(wrapper).attributes('open')).toBeDefined()

    await dialog(wrapper).trigger('cancel')
    await flushPromises()

    expect(dialog(wrapper).attributes('open')).toBeUndefined()
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('the native dialog close event also closes the confirmation', async () => {
    setLoggedIn()
    const { wrapper } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    expect(dialog(wrapper).attributes('open')).toBeDefined()

    await dialog(wrapper).trigger('close')
    await flushPromises()

    expect(dialog(wrapper).attributes('open')).toBeUndefined()
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('confirmed logout calls the API, clears the session and lands on Login', async () => {
    setLoggedIn()
    localStorage.setItem('sessionToken', 'token-abc')
    localStorage.setItem('currentUser', JSON.stringify({ id: 'u1' }))
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await dialogButton(wrapper, 'Log Out').trigger('click')
    await flushPromises()

    expect(api.logout).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('sessionToken')).toBeNull()
    expect(localStorage.getItem('currentUser')).toBeNull()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(dialog(wrapper).attributes('open')).toBeUndefined()
  })

  it('keeps the dialog open and shows the error when logout fails', async () => {
    setLoggedIn()
    vi.mocked(api.logout).mockRejectedValueOnce(new Error('Network unavailable'))
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await dialogButton(wrapper, 'Log Out').trigger('click')
    await flushPromises()

    expect(dialog(wrapper).attributes('open')).toBeDefined()
    expect(dialog(wrapper).get('[role="alert"]').text()).toContain('Network unavailable')
    expect(router.currentRoute.value.path).not.toBe('/login')
  })

  it('disables the Log Out button and prevents repeated requests while logging out', async () => {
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
    const confirm = dialogButton(wrapper, 'Log Out')
    await confirm.trigger('click')
    await flushPromises()

    expect(dialogButton(wrapper, 'Logging out…').attributes('disabled')).toBeDefined()

    await dialogButton(wrapper, 'Logging out…').trigger('click')
    await flushPromises()
    expect(api.logout).toHaveBeenCalledTimes(1)

    finishLogout()
    await flushPromises()
    expect(dialog(wrapper).attributes('open')).toBeUndefined()
    expect(currentUser.value).toBeNull()
  })

  it('shows a fallback message when logout rejects with a non-Error value', async () => {
    setLoggedIn()
    vi.mocked(api.logout).mockRejectedValueOnce('network down')
    const { wrapper, router } = mountNavbar()

    await desktopTrigger(wrapper).trigger('click')
    await dialogButton(wrapper, 'Log Out').trigger('click')
    await flushPromises()

    expect(dialog(wrapper).get('[role="alert"]').text()).toContain(
      'Failed to log out. Please try again.',
    )
    expect(router.currentRoute.value.path).not.toBe('/login')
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

    const mobileTrigger = menu.get(`button[aria-controls="${dialogId}"]`)
    expect(mobileTrigger.text()).toContain('Log Out')

    // The mobile trigger opens the same confirmation dialog.
    await mobileTrigger.trigger('click')
    expect(dialog(wrapper).text()).toContain('Confirm Log Out')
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
})
