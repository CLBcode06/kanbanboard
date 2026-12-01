import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { isSafeUrl, useAnchorLinks } from '../components/anchorLinks'
import { api } from '../api'

vi.mock('../api', () => ({
  api: {
    getAnchorLinks: vi.fn(),
    updateAnchorLink: vi.fn(),
  },
}))

const makeLink = (id: string, position: number, link = '') => ({
  id,
  title: `Link ${position}`,
  projectId: 'proj-1',
  link,
  position,
})

/** Runs the composable and waits for its first fetch to finish */
async function setup(projectId = 'proj-1') {
  const result = useAnchorLinks(projectId)
  await flushPromises()
  return result
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(api.getAnchorLinks).mockResolvedValue([makeLink('a', 0), makeLink('b', 1)])
})

describe('isSafeUrl', () => {
  it.each(['http://example.com', 'https://example.com/path?q=1', 'HTTPS://EXAMPLE.COM'])(
    'allows %s',
    (url) => {
      expect(isSafeUrl(url)).toBe(true)
    },
  )

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,hello',
    'ftp://example.com',
    'example.com',
    'not a url',
    '',
  ])('rejects "%s"', (url) => {
    expect(isSafeUrl(url)).toBe(false)
  })
})

describe('useAnchorLinks', () => {
  describe('fetching', () => {
    it('does not call the api when the project id is empty', async () => {
      const { sortedLinks } = await setup('')

      expect(api.getAnchorLinks).not.toHaveBeenCalled()
      expect(sortedLinks.value).toEqual([])
    })

    it('fetches the links for the project, sorted by position', async () => {
      vi.mocked(api.getAnchorLinks).mockResolvedValue([
        makeLink('c', 2),
        makeLink('a', 0),
        makeLink('b', 1),
      ])

      const { sortedLinks, error } = await setup()

      expect(api.getAnchorLinks).toHaveBeenCalledWith('proj-1')
      expect(sortedLinks.value.map((l) => l.id)).toEqual(['a', 'b', 'c'])
      expect(error.value).toBeNull()
    })

    it('is loading until the request finishes', async () => {
      const { isLoading } = useAnchorLinks('proj-1')
      expect(isLoading.value).toBe(true)

      await flushPromises()
      expect(isLoading.value).toBe(false)
    })

    it('fetches again when the project id changes', async () => {
      const projectId = ref('proj-1')
      useAnchorLinks(() => projectId.value)
      await flushPromises()

      projectId.value = 'proj-2'
      await flushPromises()

      expect(api.getAnchorLinks).toHaveBeenLastCalledWith('proj-2')
      expect(api.getAnchorLinks).toHaveBeenCalledTimes(2)
    })

    it('exposes the error message when the request fails', async () => {
      vi.mocked(api.getAnchorLinks).mockRejectedValue(new Error('Server down'))

      const { error, isLoading } = await setup()

      expect(error.value).toBe('Server down')
      expect(isLoading.value).toBe(false)
    })

    it('uses a fallback message when the failure is not an Error', async () => {
      vi.mocked(api.getAnchorLinks).mockRejectedValue('nope')

      const { error } = await setup()

      expect(error.value).toBe('Failed to load anchor links')
    })
  })

  describe('saveLink', () => {
    it('saves a trimmed url and updates only that link', async () => {
      vi.mocked(api.updateAnchorLink).mockResolvedValue(makeLink('a', 0, 'https://example.com'))
      const { saveLink, sortedLinks } = await setup()

      const saved = await saveLink('a', '  https://example.com  ')

      expect(saved).toBe(true)
      expect(api.updateAnchorLink).toHaveBeenCalledWith('a', { link: 'https://example.com' })
      expect(sortedLinks.value.map((l) => l.link)).toEqual(['https://example.com', ''])
    })

    it('allows an empty value, to clear a link', async () => {
      vi.mocked(api.updateAnchorLink).mockResolvedValue(makeLink('a', 0))
      const { saveLink } = await setup()

      expect(await saveLink('a', '   ')).toBe(true)
      expect(api.updateAnchorLink).toHaveBeenCalledWith('a', { link: '' })
    })

    it('rejects an unsafe url without calling the api', async () => {
      const { saveLink, error } = await setup()

      const saved = await saveLink('a', 'javascript:alert(1)')

      expect(saved).toBe(false)
      expect(api.updateAnchorLink).not.toHaveBeenCalled()
      expect(error.value).toBe('Links must start with http:// or https://')
    })

    it('keeps the old links and reports the error when saving fails', async () => {
      vi.mocked(api.updateAnchorLink).mockRejectedValue(new Error('Anchor link not found'))
      const { saveLink, sortedLinks, error } = await setup()

      const saved = await saveLink('a', 'https://example.com')

      expect(saved).toBe(false)
      expect(error.value).toBe('Anchor link not found')
      expect(sortedLinks.value[0].link).toBe('')
    })

    it('uses a fallback message when saving fails without an Error', async () => {
      vi.mocked(api.updateAnchorLink).mockRejectedValue('nope')
      const { saveLink, error } = await setup()

      await saveLink('a', 'https://example.com')

      expect(error.value).toBe('Failed to save link')
    })

    it('clears an earlier error after a successful save', async () => {
      vi.mocked(api.updateAnchorLink).mockResolvedValue(makeLink('a', 0, 'https://example.com'))
      const { saveLink, error } = await setup()
      await saveLink('a', 'not a url')

      await saveLink('a', 'https://example.com')

      expect(error.value).toBeNull()
    })
  })
})
