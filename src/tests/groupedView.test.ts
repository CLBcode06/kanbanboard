import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PrivacyPolicy from '../views/PrivacyPolicy.vue'
import TermsOfServices from '../views/TermsOfServices.vue'
import UserSettingsView from '../views/UserSettingsView.vue'
import privacyData from '../data/privacyPolicy.json'
import termsData from '../data/termsOfServices.json'

describe('StaticViews', () => {
  describe('PrivacyPolicy.vue', () => {
    it('renders heading, metadata, notice, table of contents, and all sections', () => {
      const wrapper = mount(PrivacyPolicy)

      expect(wrapper.find('h1').text()).toContain('Privacy')
      expect(wrapper.find('h1').text()).toContain('Policy')
      expect(wrapper.text()).toContain(privacyData.description)
      expect(wrapper.text()).toContain(`Last updated: ${privacyData.lastUpdated}`)
      expect(wrapper.text()).toContain(privacyData.notice.title)
      expect(wrapper.text()).toContain(privacyData.notice.text)

      const tocLinks = wrapper.findAll('.privacy-toc a')
      expect(tocLinks).toHaveLength(privacyData.sections.length)

      for (const section of privacyData.sections) {
        const sectionEl = wrapper.find(`#${section.id}`)
        expect(sectionEl.exists()).toBe(true)
        expect(sectionEl.text()).toContain(section.title)
        if (section.contactEmail) {
          expect(sectionEl.text()).toContain(section.contactEmail)
        }
      }

      expect(wrapper.find('.privacy-footer').text()).toContain(
        `© ${new Date().getFullYear()} KanBan Board`,
      )
    })

    it('emits navigate("/") when clicking Back to Sign Up', async () => {
      const wrapper = mount(PrivacyPolicy)

      await wrapper.find('.privacy-footer a').trigger('click')

      expect(wrapper.emitted('navigate')).toEqual([['/']])
    })
  })

  describe('TermsOfServices.vue', () => {
    it('renders heading, metadata, notice, table of contents, sections, and footer', () => {
      const wrapper = mount(TermsOfServices)

      expect(wrapper.find('h1').text()).toContain('Terms of Service')
      expect(wrapper.text()).toContain(termsData.description)
      expect(wrapper.text()).toContain(`Last updated: ${termsData.lastUpdated}`)
      expect(wrapper.text()).toContain(`Reading time: ${termsData.readingTime}`)
      expect(wrapper.text()).toContain(termsData.notice.title)
      expect(wrapper.text()).toContain(termsData.notice.text)

      const tocLinks = wrapper.findAll('.terms-toc a')
      expect(tocLinks).toHaveLength(termsData.sections.length)

      for (const section of termsData.sections) {
        const sectionEl = wrapper.find(`#${section.id}`)
        expect(sectionEl.exists()).toBe(true)
        expect(sectionEl.text()).toContain(section.title)
        if (section.contactEmail) {
          expect(sectionEl.text()).toContain(section.contactEmail)
        }
      }

      const backLink = wrapper.find('.terms-footer a.back-link')
      expect(backLink.exists()).toBe(true)
      expect(backLink.attributes('href')).toBe('/')
      expect(wrapper.find('.terms-footer').text()).toContain(
        `© ${new Date().getFullYear()} KanBan Board. All rights reserved.`,
      )
    })
  })

  describe('UserSettingsView.vue', () => {
    it('mounts UserSettingsPanel', () => {
      const wrapper = mount(UserSettingsView, {
        global: {
          stubs: {
            UserSettingsPanel: {
              template: '<div class="user-settings-panel-stub" />',
            },
          },
        },
      })

      expect(wrapper.find('.user-settings-panel-stub').exists()).toBe(true)
    })
  })
})
