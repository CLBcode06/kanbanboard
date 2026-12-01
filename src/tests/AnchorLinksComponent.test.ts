import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AnchorLinks from '../components/AnchorLinks.vue'
import { api } from '../api'

vi.mock('../api', () => ({
  api: {
    getAnchorLinks: vi.fn(),
    updateAnchorLink: vi.fn(),
  },
}))

const makeLink = (link = '') => ({
  id: 'a',
  title: 'Demo',
  projectId: 'proj-1',
  link,
  position: 0,
})

function render() {
  return mount(AnchorLinks, { props: { projectId: 'proj-1' } })
}

/** Mounts the component with one saved link and waits for it to load */
async function setup(link = '') {
  vi.mocked(api.getAnchorLinks).mockResolvedValue([makeLink(link)])
  const wrapper = render()
  await flushPromises()
  return wrapper
}

/** Opens the edit form, types a url and submits it */
async function submitUrl(wrapper: Awaited<ReturnType<typeof setup>>, url: string) {
  await wrapper.get('button[aria-label$="Demo link"]').trigger('click')
  await wrapper.get('input').setValue(url)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('AnchorLinks', () => {
  describe('loading', () => {
    it('shows a loading message until the links arrive', async () => {
      vi.mocked(api.getAnchorLinks).mockResolvedValue([makeLink()])
      const wrapper = render()

      expect(wrapper.text()).toContain('Loading links...')

      await flushPromises()

      expect(wrapper.text()).not.toContain('Loading links...')
      expect(wrapper.text()).toContain('Demo')
    })
  })

  describe('display', () => {
    it('shows a safe url as a link that opens in a new tab', async () => {
      const wrapper = await setup('https://example.com')

      const anchor = wrapper.get('a')
      expect(anchor.text()).toBe('Demo')
      expect(anchor.attributes()).toMatchObject({
        href: 'https://example.com',
        target: '_blank',
        rel: 'noopener noreferrer',
      })
    })

    it.each(['', 'javascript:alert(1)'])('shows "%s" as plain text, not a link', async (link) => {
      const wrapper = await setup(link)

      expect(wrapper.find('a').exists()).toBe(false)
      expect(wrapper.text()).toContain('Demo')
    })

    it.each([
      ['', 'Add link', 'Add Demo link'],
      ['https://example.com', 'Edit', 'Edit Demo link'],
    ])('labels the button for the url "%s" as "%s"', async (link, text, label) => {
      const wrapper = await setup(link)

      const button = wrapper.get('button')
      expect(button.text()).toBe(text)
      expect(button.attributes('aria-label')).toBe(label)
    })
  })

  describe('editing', () => {
    it('opens the form with the current url filled in', async () => {
      const wrapper = await setup('https://example.com')

      await wrapper.get('button[aria-label="Edit Demo link"]').trigger('click')

      expect(wrapper.get('input').element.value).toBe('https://example.com')
    })

    it('closes the form and shows the new link after saving', async () => {
      vi.mocked(api.updateAnchorLink).mockResolvedValue(makeLink('https://example.com/new'))
      const wrapper = await setup()

      await submitUrl(wrapper, 'https://example.com/new')

      expect(api.updateAnchorLink).toHaveBeenCalledWith('a', { link: 'https://example.com/new' })
      expect(wrapper.find('form').exists()).toBe(false)
      expect(wrapper.get('a').attributes('href')).toBe('https://example.com/new')
    })

    it('keeps the form open and shows the error when saving fails', async () => {
      vi.mocked(api.updateAnchorLink).mockRejectedValue(new Error('Server down'))
      const wrapper = await setup()

      await submitUrl(wrapper, 'https://example.com')

      expect(wrapper.get('input').element.value).toBe('https://example.com')
      expect(wrapper.get('[role="alert"]').text()).toBe('Server down')
    })

    it('closes the form without saving when cancelled', async () => {
      const wrapper = await setup()
      await wrapper.get('button[aria-label="Add Demo link"]').trigger('click')
      await wrapper.get('input').setValue('https://example.com')

      await wrapper.get('button[type="button"]').trigger('click')

      expect(wrapper.find('form').exists()).toBe(false)
      expect(wrapper.find('a').exists()).toBe(false)
      expect(api.updateAnchorLink).not.toHaveBeenCalled()
    })
  })
})
