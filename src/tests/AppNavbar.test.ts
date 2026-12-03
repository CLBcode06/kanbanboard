import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppNavbar from '../components/layout/AppNavbar.vue'

describe('AppNavbar', () => {
  it('shows the CM6311 brand as a link to the app', () => {
    const wrapper = mount(AppNavbar)

    const brand = wrapper.get('a[href="/"]')
    expect(brand.text()).toContain('CM6311')
  })

  it('renders a decorative geometric logo', () => {
    const wrapper = mount(AppNavbar)

    expect(wrapper.find('a[href="/"] [aria-hidden="true"]').exists()).toBe(true)
  })

  it('only links to destinations that exist', () => {
    const wrapper = mount(AppNavbar)

    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(['/', '/', '/settings', '/teams', '/projects']) // brand + Home + nav links (mobile menu starts closed)
  })

  it('renders the functional navigation links', () => {
    const wrapper = mount(AppNavbar)

    const links = wrapper.findAll('ul li a').map((a) => ({
      label: a.text(),
      href: a.attributes('href'),
    }))
    expect(links).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Settings', href: '/settings' },
      { label: 'Teams', href: '/teams' },
      { label: 'Projects', href: '/projects' },
    ])
  })

  it('hides Board until its destination exists', () => {
    const wrapper = mount(AppNavbar)

    expect(wrapper.text()).not.toContain('Board')
  })

  it('never renders dead links for prepared destinations', () => {
    const wrapper = mount(AppNavbar)

    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs.every((href) => href !== undefined && href !== '#' && href !== '')).toBe(true)
  })

  it('marks the current page link as active', () => {
    const wrapper = mount(AppNavbar)

    // happy-dom's default location is http://localhost/, so Home is the current page
    const home = wrapper.findAll('a[href="/"]').find((a) => a.text() === 'Home')
    expect(home!.attributes('aria-current')).toBe('page')
  })

  it('opens and closes the mobile menu with the toggle button', async () => {
    const wrapper = mount(AppNavbar)

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    const menu = wrapper.get('#mobile-menu')
    expect(menu.findAll('a').map((a) => a.text())).toEqual([
      'Home',
      'Settings',
      'Teams',
      'Projects',
    ])

    await toggle.trigger('click')
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)
  })

  it('closes the mobile menu with the Escape key', async () => {
    const wrapper = mount(AppNavbar)

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    await toggle.trigger('click')
    expect(wrapper.find('#mobile-menu').exists()).toBe(true)

    await toggle.trigger('keyup', { key: 'Escape' })
    expect(wrapper.find('#mobile-menu').exists()).toBe(false)
  })

  it('connects the toggle to the menu for screen readers', () => {
    const wrapper = mount(AppNavbar)

    const toggle = wrapper.get('button[aria-label="Toggle navigation menu"]')
    expect(toggle.attributes('aria-controls')).toBe('mobile-menu')
  })
})
