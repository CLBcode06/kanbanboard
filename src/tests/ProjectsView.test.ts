import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProjectsView from '../views/ProjectsView.vue'
import { api } from '../api'
import { currentUser, sessionToken } from '../stores/auth'
import type {
  ProjectMemberDetails,
  ProjectWithRole,
  TeamMemberDetails,
  TeamSummary,
} from '../../server/db/schema'

vi.mock('../api', () => ({
  api: {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
    getCurrentUser: vi.fn(),
    getTeams: vi.fn(),
    getTeam: vi.fn(),
    getProjectMembers: vi.fn(),
    getProjectTeams: vi.fn(),
    addProjectTeam: vi.fn(),
    removeProjectTeam: vi.fn(),
    findProjectCandidate: vi.fn(),
    addProjectMember: vi.fn(),
    updateProjectMember: vi.fn(),
    removeProjectMember: vi.fn(),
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

const projectA: ProjectWithRole = {
  id: 'proj-a',
  name: 'Website redesign',
  ownerId: 'user-1',
  createdAt: '2026-11-02 09:00:00',
  updatedAt: '2026-11-02 09:00:00',
  role: 'admin',
}

const projectB: ProjectWithRole = {
  id: 'proj-b',
  name: 'Mobile app',
  ownerId: 'user-1',
  createdAt: '2026-11-03 09:00:00',
  updatedAt: '2026-11-03 09:00:00',
  role: 'admin',
}

const team: TeamSummary = {
  id: 'team-1',
  title: 'Core',
  description: 'Core team',
  ownerId: 'user-1',
  createdAt: '2026-11-04 09:00:00',
  role: 'admin',
}

const graceMember: TeamMemberDetails = {
  userId: 'user-2',
  firstName: 'Grace',
  lastName: 'Hopper',
  email: 'grace@example.com',
  joinedAt: '2026-11-04 09:00:00',
  role: 'developer',
}

const linusMember: TeamMemberDetails = {
  userId: 'user-3',
  firstName: 'Linus',
  lastName: 'Torvalds',
  email: 'linus@example.com',
  joinedAt: '2026-11-04 09:00:00',
  role: 'senior_developer',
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
  vi.mocked(api.getTeams).mockResolvedValue([])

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
    let resolveList!: (value: ProjectWithRole[]) => void
    vi.mocked(api.listProjects).mockReturnValue(
      new Promise<ProjectWithRole[]>((resolve) => {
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

  it('shows the user’s project role on each card', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([
      { ...projectA, role: 'admin' },
      { ...projectA, id: 'proj-c', name: 'Shared board', role: 'developer' },
    ])

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Admin')
    expect(wrapper.text()).toContain('Developer')
  })

  it('hides management actions the user’s role does not permit', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([
      { ...projectA, id: 'proj-dev', name: 'Dev board', role: 'developer' },
    ])

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find(`a[href="/project/proj-dev"]`).exists()).toBe(true) // can open board
    expect(wrapper.find(`button[aria-label="Rename Dev board"]`).exists()).toBe(false)
    expect(wrapper.find(`button[aria-label="Manage members of Dev board"]`).exists()).toBe(false)
    expect(wrapper.find(`button[aria-label="Delete Dev board"]`).exists()).toBe(false)
  })

  it('shows Members and Rename but not Delete for Project Managers', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([
      { ...projectA, id: 'proj-pm', name: 'PM board', role: 'project_manager' },
    ])

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find(`button[aria-label="Rename PM board"]`).exists()).toBe(true)
    expect(wrapper.find(`button[aria-label="Manage members of PM board"]`).exists()).toBe(true)
    expect(wrapper.find(`button[aria-label="Delete PM board"]`).exists()).toBe(false)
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

    expect(vi.mocked(api.createProject)).toHaveBeenCalledWith({
      name: 'New Project',
      members: [], // no team selected -> personal project
    })
    expect(wrapper.text()).toContain('New Project')
  })

  it('lists a selected team’s members with role dropdowns and a locked Admin row', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])
    vi.mocked(api.getTeams).mockResolvedValue([team])
    vi.mocked(api.getTeam).mockResolvedValue({
      ...team,
      members: [graceMember, linusMember],
    })

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    await wrapper.get('#project-team').setValue('team-1')
    await flushPromises()

    const dialog = wrapper.findAll('dialog')[0]
    expect(dialog.text()).toContain('Project members')
    expect(dialog.text()).toContain('Grace Hopper')
    expect(dialog.text()).toContain('Linus Torvalds')
    // The creator is shown once, as the locked Admin.
    expect(dialog.text()).toContain('Ada Lovelace (you)')
    expect(dialog.text()).toContain('Admin (locked)')
    expect(dialog.text()).not.toContain('admin') // no lowercase Admin option offered

    const selects = dialog.findAll('select[aria-label^="Project role"]')
    expect(selects).toHaveLength(2)
    // Team roles map to initial project roles: developer stays, senior stays.
    expect((selects[0].element as HTMLSelectElement).value).toBe('developer')
    expect((selects[1].element as HTMLSelectElement).value).toBe('senior_developer')
  })

  it('creates a project with the selected team and configured roles', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])
    vi.mocked(api.getTeams).mockResolvedValue([team])
    vi.mocked(api.getTeam).mockResolvedValue({
      ...team,
      members: [graceMember, linusMember],
    })
    vi.mocked(api.createProject).mockResolvedValue({ ...projectA, name: 'Team board' })

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    await wrapper.get('#project-title').setValue('Team board')
    await wrapper.get('#project-team').setValue('team-1')
    await flushPromises()

    // Change Grace to Project Manager; Linus keeps his mapped role.
    const dialog = wrapper.findAll('dialog')[0]
    const selects = dialog.findAll('select[aria-label^="Project role"]')
    await selects[0].setValue('project_manager')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(vi.mocked(api.createProject)).toHaveBeenCalledWith({
      name: 'Team board',
      teamId: 'team-1',
      members: [
        { userId: 'user-2', role: 'project_manager' },
        { userId: 'user-3', role: 'senior_developer' },
      ],
    })
  })

  it('cancelling the create dialog discards the team selection', async () => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([])
    vi.mocked(api.getTeams).mockResolvedValue([team])
    vi.mocked(api.getTeam).mockResolvedValue({ ...team, members: [graceMember] })

    const wrapper = mountView()
    await flushPromises()

    await buttonByText(wrapper, 'Create Project').trigger('click')
    await wrapper.get('#project-team').setValue('team-1')
    await flushPromises()
    expect(wrapper.findAll('dialog')[0].text()).toContain('Grace Hopper')

    await buttonByText(wrapper, 'Cancel').trigger('click')
    expect(vi.mocked(api.createProject)).not.toHaveBeenCalled()

    // Reopening starts clean: no team selected, no member rows.
    await buttonByText(wrapper, 'Create Project').trigger('click')
    expect((wrapper.get('#project-team').element as HTMLSelectElement).value).toBe('')
    expect(wrapper.findAll('dialog')[0].text()).not.toContain('Grace Hopper')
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

describe('ProjectsView member management', () => {
  const ownerRow: ProjectMemberDetails = {
    userId: 'user-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    role: 'admin',
    addedAt: '2026-11-02 09:00:00',
    isOwner: true,
  }
  const memberRow: ProjectMemberDetails = {
    userId: 'user-2',
    firstName: 'Grace',
    lastName: 'Hopper',
    email: 'grace@example.com',
    role: 'developer',
    addedAt: '2026-11-03 09:00:00',
    isOwner: false,
  }

  async function openManageDialog(wrapper: ReturnType<typeof mountView>) {
    vi.mocked(api.getProjectMembers).mockResolvedValue([ownerRow, memberRow])
    vi.mocked(api.getProjectTeams).mockResolvedValue([])
    await wrapper.get(`button[aria-label="Manage members of ${projectA.name}"]`).trigger('click')
    await flushPromises()
  }

  beforeEach(() => {
    currentUser.value = alice
    vi.mocked(api.listProjects).mockResolvedValue([projectA])
  })

  it('lists members with the owner locked as Admin and applies role changes on save', async () => {
    const wrapper = mountView()
    await flushPromises()
    await openManageDialog(wrapper)

    const dialog = wrapper.findAll('dialog')[2]
    expect(dialog.text()).toContain('Grace Hopper')
    expect(dialog.text()).toContain('Admin (locked)')

    // The owner row has no role dropdown; the member row has one.
    const rows = dialog.findAll('select[aria-label^="Project role"]')
    expect(rows).toHaveLength(1)
    await rows[0].setValue('project_manager')

    await buttonByText(wrapper, 'Save changes').trigger('click')
    await flushPromises()

    expect(vi.mocked(api.updateProjectMember)).toHaveBeenCalledWith('proj-a', 'user-2', {
      role: 'project_manager',
    })
    expect(vi.mocked(api.getProjectMembers)).toHaveBeenCalledTimes(2)
  })

  it('removes a pending member only after saving', async () => {
    vi.mocked(api.updateProjectMember).mockResolvedValue([])
    vi.mocked(api.removeProjectMember).mockResolvedValue(undefined)

    const wrapper = mountView()
    await flushPromises()
    await openManageDialog(wrapper)

    const dialog = wrapper.findAll('dialog')[2]
    const removeButton = dialog.findAll('button').find((b) => b.text() === 'Remove')
    expect(removeButton).toBeDefined()
    await removeButton!.trigger('click')

    expect(vi.mocked(api.removeProjectMember)).not.toHaveBeenCalled() // pending only

    await buttonByText(wrapper, 'Save changes').trigger('click')
    await flushPromises()

    expect(vi.mocked(api.removeProjectMember)).toHaveBeenCalledWith('proj-a', 'user-2')
  })

  it('invites an individual member by email', async () => {
    vi.mocked(api.findProjectCandidate).mockResolvedValue({
      userId: 'user-3',
      firstName: 'Linus',
      lastName: 'Torvalds',
      email: 'linus@example.com',
    })
    vi.mocked(api.addProjectMember).mockResolvedValue([])

    const wrapper = mountView()
    await flushPromises()
    await openManageDialog(wrapper)

    await buttonByText(wrapper, '+ Invite').trigger('click')
    const dialog = wrapper.findAll('dialog')[2]
    await dialog.find('input[type="email"]').setValue('linus@example.com')
    await dialog.get('form').trigger('submit')
    await flushPromises()

    expect(vi.mocked(api.findProjectCandidate)).toHaveBeenCalledWith('proj-a', 'linus@example.com')
    expect(dialog.text()).toContain('Linus Torvalds')

    await buttonByText(wrapper, 'Invite').trigger('click')
    await flushPromises()

    expect(vi.mocked(api.addProjectMember)).toHaveBeenCalledWith('proj-a', {
      userId: 'user-3',
      role: 'developer',
    })
  })

  it('adds a team to an existing project', async () => {
    vi.mocked(api.getTeams).mockResolvedValue([team])
    vi.mocked(api.getTeam).mockResolvedValue({ ...team, members: [linusMember] })
    vi.mocked(api.addProjectTeam).mockResolvedValue({ added: [] })
    vi.mocked(api.getProjectTeams)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...team, addedAt: '2026-11-04 09:00:00' }])

    const wrapper = mountView()
    await flushPromises()
    await openManageDialog(wrapper)

    await buttonByText(wrapper, '+ Add team').trigger('click')
    const dialog = wrapper.findAll('dialog')[2]
    await dialog.get('select[aria-label="Choose a team to add"]').setValue('team-1')
    await flushPromises()

    expect(dialog.text()).toContain('Linus Torvalds')

    await buttonByText(wrapper, 'Add team').trigger('click')
    await flushPromises()

    expect(vi.mocked(api.addProjectTeam)).toHaveBeenCalledWith('proj-a', {
      teamId: 'team-1',
      members: [{ userId: 'user-3', role: 'senior_developer' }],
    })
    expect(dialog.text()).toContain('Core')
  })

  it('removes a team association from a project', async () => {
    vi.mocked(api.getProjectTeams)
      .mockResolvedValueOnce([{ ...team, addedAt: '2026-11-04 09:00:00' }])
      .mockResolvedValueOnce([])
    vi.mocked(api.removeProjectTeam).mockResolvedValue(undefined)

    const wrapper = mountView()
    await flushPromises()
    await openManageDialog(wrapper)

    const dialog = wrapper.findAll('dialog')[2]
    expect(dialog.text()).toContain('Core')

    // The teams list rows are <li>s; the members list uses <div>s.
    const teamRow = dialog.findAll('li').find((li) => li.text().includes('Core'))
    expect(teamRow).toBeDefined()
    const removeButton = teamRow!.get('button')
    await removeButton.trigger('click')
    await flushPromises()

    expect(vi.mocked(api.removeProjectTeam)).toHaveBeenCalledWith('proj-a', 'team-1')
    expect(dialog.text()).not.toContain('Core') // list refreshed from the API
  })
})
