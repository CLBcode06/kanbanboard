import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProjectsView from '../views/ProjectsView.vue'
import { api } from '../api'
import { currentUser, sessionToken } from '../stores/auth'
import type { Project } from '../../server/db/schema'

vi.mock('../api', () => ({
  api: {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
    getCurrentUser: vi.fn(),
  },
}))

const alice = {
  id: 'user-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  createdAt: '2026-11-01 10:00:00',
}

const projectA: Project = {
  id: 'proj-a',
  name: 'Website redesign',
  ownerId: 'user-1',
  createdAt: '2026-11-02 09:00:00',
  updatedAt: '2026-11-02 09:00:00',
}

const projectB: Project = {
  id: 'proj-b',
  name: 'Mobile app',
  ownerId: 'user-1',
  createdAt: '2026-11-03 09:00:00',
  updatedAt: '2026-11-03 09:00:00',
}

function mountView() {
  return mount(ProjectsView, {
    global: {
      stubs: {
        RouterLink: {
          props: ['to'],
          template: '<a :href="to"><slot /></a>',
        },
      },
    },
  })
}

/** The button whose visible text matches exactly. */
function buttonByText(wrapper: ReturnType<typeof mountView>, text: string) {
  const button = wrapper.findAll('button').find((b) => b.text() === text)
  expect(button, `button "${text}" should exist`).toBeDefined()
  return button!
}

beforeEach(() => {
  vi.clearAllMocks()
  currentUser.value = null
  sessionToken.value = null

  // Ensure native <dialog> methods work in Vitest's DOM environment
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
})

describe('ProjectsView', () => {
  it('renders the authenticated user’s projects and loads them only after the session is verified', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA, projectB])

    const wrapper = mountView()

    expect(vi.mocked(api.listProjects)).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('My Projects')

    await flushPromises()
    expect(wrapper.text()).toContain('Website redesign')
    expect(wrapper.text()).toContain('Mobile app')
  })

  it('waits while the session is being restored and does not load projects', () => {
    sessionToken.value = 'stored-token'
    vi.mocked(api.listProjects).mockResolvedValue([])

    const wrapper = mountView()

    expect(wrapper.text()).toContain('Restoring your session…')
    expect(vi.mocked(api.listProjects)).not.toHaveBeenCalled()
  })

  it('shows a sign-in prompt with a login link when unauthenticated', () => {
    const wrapper = mountView()

    expect(wrapper.text()).toContain('Sign in to view your projects')
    expect(wrapper.find('a[href="/login"]').exists()).toBe(true)
    expect(vi.mocked(api.listProjects)).not.toHaveBeenCalled()
  })

  it('shows a loading state while projects load', async () => {
    currentUser.value = alice
    let resolveList!: (value: Project[]) => void
    vi.mocked(api.listProjects).mockReturnValue(
      new Promise<Project[]>((resolve) => {
        resolveList = resolve
      }),
    )

    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('Loading projects…')

    resolveList([])
    await flushPromises()
    expect(wrapper.text()).toContain('No projects yet')
  })

  it('shows an empty state when there are no projects', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('No projects yet')
    expect(wrapper.text()).toContain('Create your first project to get started.')
  })

  it('shows the API error and allows retrying', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockRejectedValueOnce(new Error('Server exploded'))

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Server exploded')

    vi.mocked(api.listProjects).mockResolvedValueOnce([projectA])
    await buttonByText(wrapper, 'Try again').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Website redesign')
  })

  it('creates a project with a trimmed title and adds it to the list', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])
    vi.mocked(api.createProject).mockResolvedValue({ ...projectA, name: 'New Project' })

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    await wrapper.get('#project-title').setValue('   New Project   ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(vi.mocked(api.createProject)).toHaveBeenCalledWith({ name: 'New Project' })
    expect(wrapper.text()).toContain('New Project')
  })

  it('rejects an empty title without calling the API', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter a project title.')
    expect(vi.mocked(api.createProject)).not.toHaveBeenCalled()
  })

  it('prevents duplicate submissions while a create is in flight', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])
    vi.mocked(api.createProject).mockReturnValue(new Promise(() => {}))

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    await wrapper.get('#project-title').setValue('Slow project')

    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')

    expect(vi.mocked(api.createProject)).toHaveBeenCalledTimes(1)
  })

  it('links every project card to its Kanban board', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA])

    const wrapper = mountView()
    await flushPromises()

    const link = wrapper.find(`a[href="/project/${projectA.id}"]`)
    expect(link.exists()).toBe(true)
    expect(link.text()).toBe('Website redesign')
  })

  it('renames a project and updates the card', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA])
    vi.mocked(api.renameProject).mockResolvedValue({ ...projectA, name: 'Renamed site' })

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Rename').trigger('click')
    expect((wrapper.get('#project-title').element as HTMLInputElement).value).toBe(
      'Website redesign',
    )

    await wrapper.get('#project-title').setValue('  Renamed site  ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(vi.mocked(api.renameProject)).toHaveBeenCalledWith('proj-a', { name: 'Renamed site' })
    expect(wrapper.text()).toContain('Renamed site')
    expect(wrapper.text()).not.toContain('Website redesign')
  })

  it('deletes a project only after confirmation', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA, projectB])
    vi.mocked(api.deleteProject).mockResolvedValue(undefined)

    const wrapper = mountView()
    await flushPromises()

    const deleteDialogEl = wrapper.findAll('dialog')[1]

    // Cancel first: nothing is deleted.
    await wrapper.get(`button[aria-label="Delete ${projectA.name}"]`).trigger('click')
    expect(deleteDialogEl.text()).toContain('Delete project?')
    await deleteDialogEl.findAll('button')[0].trigger('click')
    expect(vi.mocked(api.deleteProject)).not.toHaveBeenCalled()

    // Confirm: the project disappears from the list.
    await wrapper.get(`button[aria-label="Delete ${projectA.name}"]`).trigger('click')
    await buttonByText(wrapper, 'Delete project').trigger('click')
    await flushPromises()

    expect(vi.mocked(api.deleteProject)).toHaveBeenCalledWith('proj-a')
    expect(wrapper.text()).not.toContain('Website redesign')
    expect(wrapper.text()).toContain('Mobile app')
  })

  it('falls back to the sign-in prompt when the session has expired', async () => {
    currentUser.value = alice
    sessionToken.value = 'expired-token'
    vi.mocked(api.listProjects).mockRejectedValueOnce(new Error('Invalid or expired session'))
    vi.mocked(api.getCurrentUser).mockRejectedValueOnce(new Error('Session expired or invalid'))

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Sign in to view your projects')
    expect(currentUser.value).toBeNull()
    expect(sessionToken.value).toBeNull()
  })

  it('keeps the session when a non-authentication error occurs', async () => {
    currentUser.value = alice
    sessionToken.value = 'valid-token'
    vi.mocked(api.listProjects).mockRejectedValueOnce(new Error('Server exploded'))

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Server exploded')
    expect(vi.mocked(api.getCurrentUser)).not.toHaveBeenCalled()
    expect(currentUser.value).toEqual(alice)
  })

  it('keeps the session when the server still accepts it after a list error', async () => {
    currentUser.value = alice
    sessionToken.value = 'valid-token'
    vi.mocked(api.listProjects).mockRejectedValueOnce(new Error('Invalid or expired session'))
    vi.mocked(api.getCurrentUser).mockResolvedValueOnce({ user: alice })

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Invalid or expired session')
    expect(vi.mocked(api.getCurrentUser)).toHaveBeenCalledOnce()
    expect(currentUser.value).toEqual(alice)
    expect(sessionToken.value).toBe('valid-token')
  })

  it('does not show the create button to unauthenticated visitors', () => {
    const wrapper = mountView()

    expect(wrapper.findAll('button').some((b) => b.text() === 'Create Project')).toBe(false)
    expect(wrapper.text()).toContain('Log in')
  })

  it('shows the API error and keeps the dialog open when creating fails', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])
    vi.mocked(api.createProject).mockRejectedValueOnce(new Error('Title already taken'))

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    await wrapper.get('#project-title').setValue('Duplicate')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Title already taken')
    expect(wrapper.findAll('dialog')[0].attributes('open')).toBeDefined()
    expect(wrapper.text()).not.toContain('Duplicate') // not added to the list
  })

  it('shows the API error and keeps the dialog open when renaming fails', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA])
    vi.mocked(api.renameProject).mockRejectedValueOnce(new Error('Not allowed'))

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Rename').trigger('click')
    await wrapper.get('#project-title').setValue('Hijacked')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Not allowed')
    expect(wrapper.text()).toContain('Website redesign') // list unchanged
    expect(wrapper.findAll('dialog')[0].attributes('open')).toBeDefined()
  })

  it('rejects an empty title when renaming', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA])

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Rename').trigger('click')
    await wrapper.get('#project-title').setValue('   ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Please enter a project title.')
    expect(vi.mocked(api.renameProject)).not.toHaveBeenCalled()
  })

  it('closes the create dialog without calling the API when cancelled', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    expect(wrapper.findAll('dialog')[0].attributes('open')).toBeDefined()

    await buttonByText(wrapper, 'Cancel').trigger('click')

    expect(wrapper.findAll('dialog')[0].attributes('open')).toBeUndefined()
    expect(vi.mocked(api.createProject)).not.toHaveBeenCalled()
  })

  it('keeps the project listed and shows the error when deleting fails', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA])
    vi.mocked(api.deleteProject).mockRejectedValueOnce(new Error('Server error'))

    const wrapper = mountView()
    await flushPromises()

    await wrapper.get(`button[aria-label="Delete ${projectA.name}"]`).trigger('click')
    await buttonByText(wrapper, 'Delete project').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Server error')
    expect(wrapper.text()).toContain('Website redesign')
    expect(wrapper.findAll('dialog')[1].attributes('open')).toBeDefined()
  })
})
