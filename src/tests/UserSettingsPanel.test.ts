import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import UserSettingsPanel from '../components/UserSettingsPanel.vue'
import { api } from '@/api'
import { currentUser } from '../stores/auth'

vi.mock('@/api', () => ({
  api: {
    getUserSettings: vi.fn(),
    updateUserSettings: vi.fn(),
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

beforeEach(() => {
  vi.clearAllMocks()
  currentUser.value = null
})

afterEach(() => {
  currentUser.value = null
})

describe('UserSettingsPanel', () => {
  it('signed out: renders the settings without fetching private data', async () => {
    const wrapper = mount(UserSettingsPanel)
    await flushPromises()

    expect(api.getUserSettings).not.toHaveBeenCalled()
    expect((wrapper.get('input[type="email"]').element as HTMLInputElement).value).toBe('')
    expect(wrapper.get('.save_button').attributes('disabled')).toBeDefined()
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)
  })

  it('signed out: the dark mode toggle still works locally', async () => {
    const wrapper = mount(UserSettingsPanel)

    const checkbox = wrapper.get('input[type="checkbox"]')
    await checkbox.setValue(true)
    await flushPromises()

    expect((checkbox.element as HTMLInputElement).checked).toBe(true)
  })

  it("signed in: loads the user's settings and email", async () => {
    currentUser.value = alice
    vi.mocked(api.getUserSettings).mockResolvedValue({ darkMode: true })

    const wrapper = mount(UserSettingsPanel)
    await flushPromises()

    expect(api.getUserSettings).toHaveBeenCalledWith('user-1')
    expect((wrapper.get('input[type="email"]').element as HTMLInputElement).value).toBe(
      'ada@example.com',
    )
    expect((wrapper.get('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(true)
    expect(wrapper.get('.save_button').attributes('disabled')).toBeUndefined()
  })
})
