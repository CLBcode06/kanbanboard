import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppFooter from '../components/layout/AppFooter.vue'

describe('AppFooter', () => {
  it('uses a footer landmark', () => {
    const wrapper = mount(AppFooter)

    expect(wrapper.find('footer').exists()).toBe(true)
  })

  it('shows the temporary identifier and group number', () => {
    const wrapper = mount(AppFooter)

    expect(wrapper.text()).toContain('CM6311')
    expect(wrapper.text()).toContain('Group 2')
  })

  it('shows the tagline', () => {
    const wrapper = mount(AppFooter)

    expect(wrapper.text()).toContain('Built for better teamwork.')
  })

  it('contains no copyright notice', () => {
    const wrapper = mount(AppFooter)

    expect(wrapper.text()).not.toContain('©')
    expect(wrapper.text().toLowerCase()).not.toContain('copyright')
  })

  it('has a single functional link back to the app and no dead links', () => {
    const wrapper = mount(AppFooter)

    const links = wrapper.findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0].attributes('href')).toBe('/')
  })

  it('omits Privacy and Terms links because those pages do not exist yet', () => {
    const wrapper = mount(AppFooter)

    expect(wrapper.text()).not.toContain('Privacy')
    expect(wrapper.text()).not.toContain('Terms')
  })
})
