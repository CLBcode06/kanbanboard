import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api'
import { getCurrentUserId } from '../auth'
import ProjectsView from '../views/ProjectsView.vue'
import type { Project } from '../../server/db/schema'

// Replace the API and the session lookup with fakes.
vi.mock('../api', () => ({
  api: {
    getProjects: vi.fn(),
    createProject: vi.fn(),
  },
}))

vi.mock('../auth', () => ({
  getCurrentUserId: vi.fn(),
}))

const mocked = vi.mocked(api)
const mockedUserId = vi.mocked(getCurrentUserId)

function makeProject(id: string, name: string): Project {
  return { id, name, ownerId: 'user-1', createdAt: '', updatedAt: '' }
}

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/projects', name: 'projects', component: { template: '<div />' } },
      { path: '/projects/:projectId', name: 'project-board', component: { template: '<div />' } },
    ],
  })
  await router.push('/projects')
  await router.isReady()

  const wrapper = mount(ProjectsView, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

async function openCreateForm(wrapper: Awaited<ReturnType<typeof mountView>>) {
  const button = wrapper.findAll('button').find((b) => b.text() === 'Create Project')
  await button!.trigger('click')
}

describe('ProjectsView', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockedUserId.mockResolvedValue('user-1')
    mocked.getProjects.mockResolvedValue([])
    mocked.createProject.mockResolvedValue(makeProject('p1', 'New'))
  })

  it('shows a loading state while authentication is being resolved', async () => {
    let resolveUser!: (id: string | null) => void
    mockedUserId.mockImplementation(
      () =>
        new Promise<string | null>((resolve) => {
          resolveUser = resolve
        }),
    )
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('Loading…')
    expect(wrapper.text()).not.toContain('Sign in required')

    resolveUser('user-1')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Loading…')
    expect(wrapper.text()).toContain('No projects yet')
  })

  it('shows a sign-in state and makes no API calls when there is no authenticated user', async () => {
    mockedUserId.mockResolvedValue(null)
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('Sign in required')
    expect(mocked.getProjects).not.toHaveBeenCalled()
  })

  it("shows the heading and lists the authenticated user's projects", async () => {
    mocked.getProjects.mockResolvedValue([makeProject('p1', 'Alpha'), makeProject('p2', 'Beta')])
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('My Projects')
    expect(wrapper.text()).toContain('Alpha')
    expect(wrapper.text()).toContain('Beta')
    expect(mocked.getProjects).toHaveBeenCalledTimes(1)
  })

  it('shows an empty state when the user has no projects', async () => {
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('No projects yet')
  })

  it('shows the API error when loading projects fails', async () => {
    mocked.getProjects.mockRejectedValue(new Error('Request failed (500)'))
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('Request failed (500)')
  })

  it('returns to the sign-in state when the session has expired', async () => {
    mocked.getProjects.mockRejectedValue(
      Object.assign(new Error('Invalid or expired session'), { status: 401 }),
    )
    const wrapper = await mountView()

    expect(wrapper.text()).toContain('Sign in required')
    expect(wrapper.text()).not.toContain('Invalid or expired session')
  })

  it('creates a project with the trimmed title and reloads the list', async () => {
    const wrapper = await mountView()

    await openCreateForm(wrapper)
    await wrapper.get('#project-title').setValue('  Sprint One  ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    // Ownership comes from the session server-side, so only the name is sent.
    expect(mocked.createProject).toHaveBeenCalledWith({ name: 'Sprint One' })
    expect(mocked.getProjects).toHaveBeenCalledTimes(2) // initial load + reload
    expect(wrapper.find('#project-title').exists()).toBe(false) // form closed again
  })

  it('rejects an empty or whitespace-only title without calling the API', async () => {
    const wrapper = await mountView()

    await openCreateForm(wrapper)
    await wrapper.get('#project-title').setValue('   ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocked.createProject).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Please enter a project title.')
  })

  it('prevents duplicate submissions while a project is being created', async () => {
    let resolveCreate!: (value: Project) => void
    mocked.createProject.mockImplementation(
      () =>
        new Promise<Project>((resolve) => {
          resolveCreate = resolve
        }),
    )
    const wrapper = await mountView()

    await openCreateForm(wrapper)
    await wrapper.get('#project-title').setValue('Board')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocked.createProject).toHaveBeenCalledTimes(1)

    resolveCreate(makeProject('p1', 'Board'))
    await flushPromises()
  })

  it('shows the API error when creating a project fails', async () => {
    mocked.createProject.mockRejectedValue(new Error('Request failed (500)'))
    const wrapper = await mountView()

    await openCreateForm(wrapper)
    await wrapper.get('#project-title').setValue('Board')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Request failed (500)')
    expect(mocked.getProjects).toHaveBeenCalledTimes(1) // no reload after a failure
  })

  it('links each project to its own Kanban board route', async () => {
    mocked.getProjects.mockResolvedValue([makeProject('p1', 'Alpha'), makeProject('p2', 'Beta')])
    const wrapper = await mountView()

    const hrefs = wrapper.findAll('ul a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(['/projects/p1', '/projects/p2'])
  })
})
