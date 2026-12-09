import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type * as VueRouter from 'vue-router'
import TeamsView from '../views/TeamsView.vue'
import TeamView from '../views/TeamView.vue'
import { api } from '@/api.ts'
import type { IssueAssignee } from '@/api.ts'
import type { TeamSummary, TeamWithMembers } from '@/../server/db/schema'

const pushMock = vi.fn()
const replaceMock = vi.fn()
const mockCurrentUser = ref<IssueAssignee | null>(null)

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof VueRouter>()
  return {
    ...actual,
    useRouter: () => ({
      push: pushMock,
      replace: replaceMock,
    }),
  }
})

vi.mock('@/stores/auth', () => ({
  get currentUser() {
    return mockCurrentUser
  },
}))

vi.mock('@/api.ts', () => ({
  api: {
    getTeams: vi.fn(),
    createTeam: vi.fn(),
    getTeam: vi.fn(),
    updateTeam: vi.fn(),
    findTeamCandidate: vi.fn(),
    addTeamMember: vi.fn(),
    removeTeamMember: vi.fn(),
    transferOwnership: vi.fn(),
  },
}))

const aUser: IssueAssignee = {
  id: 'user-1',
  firstName: 'Alice',
  lastName: 'Admin',
  email: 'alice@example.com',
  createdAt: '2026-01-01T00:00:00.000Z',
  isSuperAdmin: false,
}

const RouterLinkStub = {
  props: ['to'],
  template: '<a :href="to"><slot /></a>',
}

describe('TeamsView.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCurrentUser.value = { ...aUser }
  })

  function mountTeamsView() {
    return mount(TeamsView, {
      attachTo: document.body,
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })
  }

  it('redirects to /login and skips getTeams when user is logged out', async () => {
    mockCurrentUser.value = null
    const wrapper = mountTeamsView()
    await flushPromises()

    expect(replaceMock).toHaveBeenCalledWith('/login')
    expect(api.getTeams).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('renders loaded teams with initials and role labels, or empty/error states', async () => {
    const sampleTeams: TeamSummary[] = [
      {
        id: 't1',
        title: 'Core Platform',
        description: 'Backend & APIs',
        ownerId: 'user-1',
        createdAt: '2026-01-01 10:00:00',
        role: 'admin',
      },
      {
        id: 't2',
        title: 'Design Ops',
        description: 'UI systems',
        ownerId: 'user-2',
        createdAt: '2026-01-02 10:00:00',
        role: 'senior_developer',
      },
    ]

    vi.mocked(api.getTeams).mockResolvedValueOnce(sampleTeams)
    const wrapper = mountTeamsView()
    expect(wrapper.text()).toContain('Loading teams…')
    await flushPromises()

    expect(wrapper.text()).toContain('CO')
    expect(wrapper.text()).toContain('Core Platform')
    expect(wrapper.text()).toContain('Admin')
    expect(wrapper.text()).toContain('DE')
    expect(wrapper.text()).toContain('Senior developer')
    wrapper.unmount()

    // Empty state
    vi.mocked(api.getTeams).mockResolvedValueOnce([])
    const emptyWrapper = mountTeamsView()
    await flushPromises()
    expect(emptyWrapper.text()).toContain('You are not in any teams yet.')
    emptyWrapper.unmount()

    // Error state
    vi.mocked(api.getTeams).mockRejectedValueOnce(new Error('Failed to load teams'))
    const errWrapper = mountTeamsView()
    await flushPromises()
    expect(errWrapper.text()).toContain('Failed to load teams')
    errWrapper.unmount()
  })

  it('validates, cancels, handles errors, and creates a new team', async () => {
    vi.mocked(api.getTeams).mockResolvedValue([])
    const wrapper = mountTeamsView()
    await flushPromises()

    // Open create form & focus title input
    await wrapper.find('button').trigger('click')
    await flushPromises()
    const titleInput = wrapper.find('input[maxlength="100"]')
    expect(document.activeElement).toBe(titleInput.element)

    // Validation error when fields are blank
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()
    expect(wrapper.text()).toContain('Enter a title and a description')
    expect(api.createTeam).not.toHaveBeenCalled()

    // API error
    await titleInput.setValue('Alpha Squad')
    await wrapper.find('textarea').setValue('New squad description')
    vi.mocked(api.createTeam).mockRejectedValueOnce(new Error('Duplicate team title'))
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()
    expect(wrapper.text()).toContain('Duplicate team title')

    // Success redirects to /teams/:id
    vi.mocked(api.createTeam).mockResolvedValueOnce({
      id: 'team-99',
      title: 'Alpha Squad',
      description: 'New squad description',
      ownerId: 'user-1',
      createdAt: '2026-01-05 10:00:00',
    })
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()
    expect(pushMock).toHaveBeenCalledWith('/teams/team-99')

    // Cancel closes form
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')
      ?.trigger('click')
    expect(wrapper.find('form').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('TeamView.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCurrentUser.value = { ...aUser }
  })

  function makeTeam(overrides: Partial<TeamWithMembers> = {}): TeamWithMembers {
    return {
      id: 'team-1',
      title: 'Core Platform',
      description: 'Core engineering team',
      ownerId: 'user-1',
      createdAt: '2026-01-01 10:00:00',
      members: [
        {
          userId: 'user-1',
          firstName: 'Alice',
          lastName: 'Admin',
          email: 'alice@example.com',
          role: 'admin',
          joinedAt: '2026-01-01 10:00:00',
        },
        {
          userId: 'user-2',
          firstName: 'Bob',
          lastName: 'Builder',
          email: 'bob@example.com',
          role: 'developer',
          joinedAt: '2026-01-02 12:30:00',
        },
      ],
      ...overrides,
    }
  }

  function mountTeamView(teamId = 'team-1') {
    return mount(TeamView, {
      props: { teamId },
      attachTo: document.body,
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })
  }

  it('redirects to /login when logged out and shows load error when getTeam fails', async () => {
    mockCurrentUser.value = null
    const loggedOutWrapper = mountTeamView()
    await flushPromises()
    expect(replaceMock).toHaveBeenCalledWith('/login')
    expect(api.getTeam).not.toHaveBeenCalled()
    loggedOutWrapper.unmount()

    mockCurrentUser.value = { ...aUser }
    vi.mocked(api.getTeam).mockRejectedValueOnce(new Error('Team not found'))
    const errWrapper = mountTeamView()
    await flushPromises()
    expect(errWrapper.text()).toContain('Team not found')
    errWrapper.unmount()
  })

  it('paginates members beyond 5 with See more / See less and hides manage section for developers', async () => {
    const manyMembers = Array.from({ length: 6 }, (_, i) => ({
      userId: `user-${i + 1}`,
      firstName: `Member${i + 1}`,
      lastName: 'User',
      email: `m${i + 1}@example.com`,
      role: 'developer' as const,
      joinedAt: '2026-01-01 10:00:00',
    }))

    vi.mocked(api.getTeam).mockResolvedValueOnce(
      makeTeam({ ownerId: 'user-2', members: manyMembers }),
    )
    const wrapper = mountTeamView()
    await flushPromises()

    expect(wrapper.text()).toContain('6 members')
    expect(wrapper.text()).not.toContain('Member6 User')
    expect(wrapper.text()).not.toContain('Manage team')

    const toggleBtn = wrapper.findAll('button').find((b) => b.text().includes('See more (1)'))!
    await toggleBtn.trigger('click')
    expect(wrapper.text()).toContain('Member6 User')
    expect(toggleBtn.text()).toBe('See less')

    await toggleBtn.trigger('click')
    expect(wrapper.text()).not.toContain('Member6 User')
    wrapper.unmount()
  })

  it('edits team details and handles save errors', async () => {
    const initial = makeTeam()
    vi.mocked(api.getTeam).mockResolvedValueOnce(initial)
    const wrapper = mountTeamView()
    await flushPromises()

    vi.mocked(api.updateTeam).mockRejectedValueOnce(new Error('Update forbidden'))
    await wrapper.findAll('form').at(-1)!.trigger('submit.prevent')
    await flushPromises()
    expect(wrapper.text()).toContain('Update forbidden')

    vi.mocked(api.updateTeam).mockResolvedValueOnce({
      ...initial,
      title: 'Updated Platform',
      description: 'Updated description',
    })
    vi.mocked(api.getTeam).mockResolvedValueOnce(
      makeTeam({ title: 'Updated Platform', description: 'Updated description' }),
    )

    await wrapper.find('input[maxlength="100"]').setValue('Updated Platform')
    await wrapper.find('textarea').setValue('Updated description')
    await wrapper.findAll('form').at(-1)!.trigger('submit.prevent')
    await flushPromises()

    expect(wrapper.text()).toContain('Saved')
    expect(wrapper.find('h1').text()).toBe('Updated Platform')
    wrapper.unmount()
  })

  it('searches for candidates, validates email, handles errors, and adds a member', async () => {
    vi.mocked(api.getTeam).mockResolvedValue(makeTeam())
    const wrapper = mountTeamView()
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((b) => b.text() === '+ Add')!
      .trigger('click')
    await flushPromises()

    const emailInput = wrapper.find('input[type="email"]')
    expect(document.activeElement).toBe(emailInput.element)

    // Empty email validation
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()
    expect(wrapper.text()).toContain('Enter an email address')

    // Candidate not found error
    await emailInput.setValue('missing@example.com')
    vi.mocked(api.findTeamCandidate).mockRejectedValueOnce(new Error('No user with that email'))
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()
    expect(wrapper.text()).toContain('No user with that email')

    // Candidate found
    vi.mocked(api.findTeamCandidate).mockResolvedValueOnce({
      userId: 'user-3',
      firstName: 'Charlie',
      lastName: 'Coder',
      email: 'charlie@example.com',
    })
    await emailInput.setValue('charlie@example.com')
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()
    expect(wrapper.text()).toContain('Charlie Coder')

    // Add member error
    vi.mocked(api.addTeamMember).mockRejectedValueOnce(new Error('Already a member'))
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Add to team')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Already a member')

    // Add member success
    vi.mocked(api.addTeamMember).mockResolvedValueOnce(undefined as never)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Add to team')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Charlie Coder added')

    // Cancel closes add panel
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    expect(wrapper.find('input[type="email"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('removes a member (with cancel and error paths) and redirects when admin removes self', async () => {
    // Admin is user-2, owner is user-1 so user-2 can also remove themselves
    const teamWithSelfAsNonOwnerAdmin = makeTeam({
      ownerId: 'user-2',
      members: [
        {
          userId: 'user-2',
          firstName: 'Bob',
          lastName: 'Owner',
          email: 'bob@example.com',
          role: 'admin',
          joinedAt: '2026-01-01 10:00:00',
        },
        {
          userId: 'user-1',
          firstName: 'Alice',
          lastName: 'Admin',
          email: 'alice@example.com',
          role: 'admin',
          joinedAt: '2026-01-02 10:00:00',
        },
        {
          userId: 'user-3',
          firstName: 'Charlie',
          lastName: 'Dev',
          email: 'charlie@example.com',
          role: 'developer',
          joinedAt: '2026-01-03 10:00:00',
        },
      ],
    })

    vi.mocked(api.getTeam).mockResolvedValue(teamWithSelfAsNonOwnerAdmin)
    const wrapper = mountTeamView()
    await flushPromises()

    // Open confirm on Charlie & cancel
    const removeBtns = wrapper.findAll('button').filter((b) => b.text() === 'Remove')
    await removeBtns[1].trigger('click')
    expect(wrapper.text()).toContain('Remove Charlie Dev from this team?')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    expect(wrapper.text()).not.toContain('Remove Charlie Dev from this team?')

    // Error on remove
    await wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Remove')[1]
      .trigger('click')
    vi.mocked(api.removeTeamMember).mockRejectedValueOnce(new Error('Cannot remove member'))
    await wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Remove')[1]
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Cannot remove member')

    // Successful removal of Charlie
    vi.mocked(api.removeTeamMember).mockResolvedValueOnce(undefined)
    await wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Remove')[1]
      .trigger('click')
    await flushPromises()
    expect(api.removeTeamMember).toHaveBeenCalledWith('team-1', 'user-3')

    // Removing self redirects to /teams
    await wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Remove')[0]
      .trigger('click')
    vi.mocked(api.removeTeamMember).mockResolvedValueOnce(undefined)
    await wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Remove')[0]
      .trigger('click')
    await flushPromises()
    expect(pushMock).toHaveBeenCalledWith('/teams')
    wrapper.unmount()
  })

  it('transfers ownership (validating selection, cancelling, handling errors, and succeeding)', async () => {
    // Solo owner message
    vi.mocked(api.getTeam).mockResolvedValueOnce(
      makeTeam({
        members: [makeTeam().members[0]],
      }),
    )
    const soloWrapper = mountTeamView()
    await flushPromises()
    expect(soloWrapper.text()).toContain('Add another member before you can transfer ownership.')
    soloWrapper.unmount()

    // Multi-member transfer flow
    const initial = makeTeam()
    vi.mocked(api.getTeam).mockResolvedValueOnce(initial)
    const wrapper = mountTeamView()
    await flushPromises()

    // Click Transfer without selecting a member
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Transfer')!
      .trigger('click')
    expect(wrapper.text()).toContain('Choose a member to make owner')

    // Select Bob, start confirm, then cancel
    await wrapper.find('select').setValue('user-2')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Transfer')!
      .trigger('click')
    expect(wrapper.text()).toContain("Make Bob Builder the owner? They'll become an admin")

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    expect(wrapper.text()).not.toContain('Make Bob Builder the owner?')

    // Confirm and handle API error
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Transfer')!
      .trigger('click')
    vi.mocked(api.transferOwnership).mockRejectedValueOnce(new Error('Transfer failed'))
    await wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Transfer')[0]
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Transfer failed')

    // Confirm and succeed
    vi.mocked(api.transferOwnership).mockResolvedValueOnce(
      makeTeam({
        ownerId: 'user-2',
        members: [
          { ...initial.members[0], role: 'admin' },
          { ...initial.members[1], role: 'admin' },
        ],
      }),
    )
    await wrapper
      .findAll('button')
      .filter((b) => b.text() === 'Transfer')[0]
      .trigger('click')
    await flushPromises()

    expect(api.transferOwnership).toHaveBeenCalledWith('team-1', 'user-2')
    expect(wrapper.text()).toContain('Bob Builder is now the owner')
    wrapper.unmount()
  })
})
