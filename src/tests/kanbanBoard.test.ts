import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import KanbanBoard from '../components/KanbanBoard.vue'
import IssueModal from '../components/IssueModal.vue'
import IssueCard from '../components/IssueCard.vue'
import type { Issue, Column } from '../../server/db/schema'
import { api, type IssueWithAssignee, type ProjectWithColumns } from '../api'

vi.mock('../api', () => ({
  api: {
    getProject: vi.fn(),
    getColumns: vi.fn(),
    getTypes: vi.fn(),
    getProjectMembers: vi.fn(),
    // No settings row: the board falls back to the project's own columns.
    getProjectSettings: vi.fn(() => Promise.resolve(null)),
    getIssues: vi.fn(),
    createIssue: vi.fn(),
    updateIssue: vi.fn(),
    deleteIssue: vi.fn(),
  },
}))

const mockProject: ProjectWithColumns = {
  id: 'proj-1',
  name: 'Sprint 1',
  ownerId: '1',
  createdAt: '',
  updatedAt: '',
  role: 'admin',
  columns: [
    { id: 'c2', name: 'Done', projectId: 'proj-1', position: 2, createdAt: '' },
    { id: 'c0', name: 'Backlog', projectId: 'proj-1', position: 0, createdAt: '' },
    { id: 'c1', name: 'Doing', projectId: 'proj-1', position: 1, createdAt: '' },
  ],
}

const existingIssue: Issue = {
  id: 'issue-1',
  name: 'Existing Issue',
  description: '...',
  context: '...',
  columnId: 'c0',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  dueDate: null,
  assigneeId: null,
  importanceWeight: 'medium',
  position: 0,
  typeId: 'type-1',
  tool: 'Not Selected',
}

describe('KanbanBoard.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getProject).mockResolvedValue(mockProject)
    vi.mocked(api.getIssues).mockResolvedValue([])
    vi.mocked(api.getTypes).mockResolvedValue([
      { id: 'type-1', projectId: 'proj-1', title: 'Bug', colourHex: 0xff0000 },
    ])
    vi.mocked(api.getProjectMembers).mockResolvedValue([])

    // Ensure native <dialog> methods work in Vitest's DOM environment
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })
  })

  it('renders fallback title and default columns when projectId is empty', () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: '' },
    })

    expect(api.getProject).not.toHaveBeenCalled()
    expect(wrapper.find('h1').text()).toBe('Untitled Project')

    const headings = wrapper
      .findAll('h2')
      .filter((h) => !h.element.closest('dialog'))
      .map((h) => h.text())
    expect(headings).toEqual(['To Do', 'In Progress', 'In Review', 'Done'])
  })

  it('fetches project and renders columns sorted by position', async () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })

    await flushPromises()

    expect(api.getProject).toHaveBeenCalledWith('proj-1')
    expect(wrapper.find('h1').text()).toBe('Sprint 1')

    const headings = wrapper
      .findAll('h2')
      .filter((h) => !h.element.closest('dialog'))
      .map((h) => h.text())
    expect(headings).toEqual(['Backlog', 'Doing', 'Done'])
  })

  it('displays an error message if fetching the project fails', async () => {
    vi.mocked(api.getProject).mockRejectedValueOnce(new Error('Project not found'))

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'missing-id' },
    })

    await flushPromises()

    expect(wrapper.text()).toContain('Project not found')
  })

  it('opens the modal in create mode and creates a new issue on submit', async () => {
    vi.mocked(api.createIssue).mockResolvedValue({
      ...existingIssue,
      id: 'issue-2',
      name: 'New Modal Issue',
      description: 'Created from test',
      blockedByIds: [],
      blocksIds: [],
    })

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    const addButton = wrapper.find('button[title="add_issue"]')
    expect(addButton.exists()).toBe(true)
    await addButton.trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('isOpen')).toBe(true)
    expect(modal.props('issue')).toBeNull()
    expect(modal.props('defaultColumnId')).toBe('c0')

    await modal.find('input[type="text"]').setValue('New Modal Issue')
    const textareas = modal.findAll('textarea')
    await textareas[0].setValue('Created from test')

    vi.mocked(api.getIssues).mockImplementation((columnId: string) =>
      Promise.resolve(
        columnId === 'c0'
          ? [
              {
                ...existingIssue,
                id: 'issue-2',
                name: 'New Modal Issue',
                description: 'Created from test',
              },
            ]
          : [],
      ),
    )

    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(api.createIssue).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'New Modal Issue',
        description: 'Created from test',
        columnId: 'c0',
        // The submitted type is the real id fetched from the backend
        // (the first mocked type), never a placeholder like 'feature'.
        typeId: 'type-1',
      }),
    )
    expect(modal.props('isOpen')).toBe(false)
    expect(wrapper.text()).toContain('New Modal Issue')
  })

  it('opens the modal in edit mode when an IssueCard is clicked and saves changes', async () => {
    vi.mocked(api.getIssues).mockImplementation((columnId: string) =>
      Promise.resolve(columnId === 'c0' ? [existingIssue] : []),
    )
    vi.mocked(api.updateIssue).mockResolvedValue({
      ...existingIssue,
      name: 'Updated Task Title',
      blockedByIds: [],
      blocksIds: [],
    })

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    const card = wrapper.findComponent(IssueCard)
    expect(card.exists()).toBe(true)
    await card.trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('isOpen')).toBe(true)
    expect(modal.props('issue')).toEqual(existingIssue)

    const nameInput = modal.find('input[type="text"]')
    expect((nameInput.element as HTMLInputElement).value).toBe('Existing Issue')
    await nameInput.setValue('Updated Task Title')

    vi.mocked(api.getIssues).mockImplementation((columnId: string) =>
      Promise.resolve(columnId === 'c0' ? [{ ...existingIssue, name: 'Updated Task Title' }] : []),
    )

    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(api.updateIssue).toHaveBeenCalledWith(
      'issue-1',
      expect.objectContaining({
        name: 'Updated Task Title',
      }),
    )
    expect(modal.props('isOpen')).toBe(false)
    expect(wrapper.text()).toContain('Updated Task Title')
  })

  it('closes the modal without calling API when cancelled', async () => {
    vi.mocked(api.getIssues).mockImplementation((columnId: string) =>
      Promise.resolve(columnId === 'c0' ? [existingIssue] : []),
    )

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    await wrapper.findComponent(IssueCard).trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('isOpen')).toBe(true)

    const cancelBtn = modal.findAll('button').find((btn) => btn.text().includes('Cancel'))
    expect(cancelBtn).toBeDefined()
    await cancelBtn!.trigger('click')
    await flushPromises()

    expect(modal.props('isOpen')).toBe(false)
    expect(api.createIssue).not.toHaveBeenCalled()
    expect(api.updateIssue).not.toHaveBeenCalled()
  })
})

describe('KanbanBoard.vue search', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getProject).mockResolvedValue(mockProject)
    vi.mocked(api.getIssues).mockResolvedValue([])
    vi.mocked(api.getTypes).mockResolvedValue([
      { id: 'type-1', projectId: 'proj-1', title: 'Bug', colourHex: 0xff0000 },
    ])
    vi.mocked(api.getProjectMembers).mockResolvedValue([])
  })

  type TestIssue = IssueWithAssignee & {
    assignee?: {
      id: string
      firstName: string
      lastName: string
      email: string
      createdAt: string
    } | null
  }

  const makeIssue = (overrides?: Partial<TestIssue>): TestIssue => ({
    ...existingIssue,
    ...overrides,
  })

  const mockIssues = (issues: TestIssue[]) =>
    vi
      .mocked(api.getIssues)
      .mockImplementation((columnId: string) => Promise.resolve(columnId === 'c0' ? issues : []))

  const mountBoard = async () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()
    return wrapper
  }

  const searchInput = (wrapper: VueWrapper) => wrapper.find('input[aria-label="Search issues"]')

  const columnCards = (wrapper: VueWrapper, heading: string) => {
    const header = wrapper
      .findAll('h2')
      .filter((h) => !h.element.closest('dialog'))
      .find((h) => h.text() === heading)
    const columnEl = header?.element.parentElement?.parentElement
    return Array.from(columnEl?.querySelectorAll('.issue-card') ?? [])
  }

  const cardTitles = (wrapper: VueWrapper, heading: string) =>
    columnCards(wrapper, heading).map((card) => card.querySelector('h3')?.textContent ?? '')

  it('moves title-matching cards to the top and highlights them', async () => {
    mockIssues([
      makeIssue({ id: 'a', name: 'Alpha Release', position: 0 }),
      makeIssue({ id: 'b', name: 'Beta Task', position: 1 }),
      makeIssue({ id: 'c', name: 'Alpha Triage', position: 2 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('alpha')

    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Alpha Release', 'Alpha Triage', 'Beta Task'])
    const cards = columnCards(wrapper, 'Backlog')
    expect(cards[0].className).toContain('outline-amber-400')
    expect(cards[1].className).toContain('outline-amber-400')
    expect(cards[2].className).toContain('opacity-40')
    expect(cards[2].className).not.toContain('outline-amber-400')
    // Searching only changes display order; it never writes to the API.
    expect(api.updateIssue).not.toHaveBeenCalled()
  })

  it('matches partial keywords case-insensitively', async () => {
    mockIssues([
      makeIssue({ id: 'a', name: 'Design System', position: 0 }),
      makeIssue({ id: 'b', name: 'Fix Cart Bug', position: 1 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('CAR')
    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Fix Cart Bug', 'Design System'])

    await searchInput(wrapper).setValue('sys')
    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Design System', 'Fix Cart Bug'])
  })

  it('matches keywords found in issue descriptions', async () => {
    mockIssues([
      makeIssue({ id: 'a', name: 'T-1', description: 'Handle login redirect', position: 0 }),
      makeIssue({ id: 'b', name: 'T-2', description: 'Polish icons', position: 1 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('login')
    expect(cardTitles(wrapper, 'Backlog')).toEqual(['T-1', 'T-2'])
  })

  it('matches the name of the user assigned to a card', async () => {
    mockIssues([
      makeIssue({
        id: 'a',
        name: 'Widget',
        position: 0,
        assignee: {
          id: 'u1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@example.com',
          createdAt: '',
          isSuperAdmin: false,
        },
      }),
      makeIssue({ id: 'b', name: 'Gadget', position: 1 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('lovelace')
    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Widget', 'Gadget'])
    expect(columnCards(wrapper, 'Backlog')[1].className).toContain('opacity-40')

    await searchInput(wrapper).setValue('Ada')
    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Widget', 'Gadget'])
  })

  it('reorders within each column without moving cards between columns', async () => {
    vi.mocked(api.getIssues).mockImplementation((columnId: string) => {
      const issues: TestIssue[] =
        columnId === 'c0'
          ? [
              makeIssue({ id: 'a', name: 'Plain One', columnId: 'c0', position: 0 }),
              makeIssue({ id: 'b', name: 'Zebra Fix', columnId: 'c0', position: 1 }),
            ]
          : columnId === 'c1'
            ? [
                makeIssue({ id: 'c', name: 'Zebra Tune', columnId: 'c1', position: 0 }),
                makeIssue({ id: 'd', name: 'Plain Two', columnId: 'c1', position: 1 }),
              ]
            : []
      return Promise.resolve(issues)
    })
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('zebra')

    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Zebra Fix', 'Plain One'])
    expect(cardTitles(wrapper, 'Doing')).toEqual(['Zebra Tune', 'Plain Two'])
  })

  it('restores the original order and appearance when the search is cleared', async () => {
    mockIssues([
      makeIssue({ id: 'a', name: 'Alpha Release', position: 0 }),
      makeIssue({ id: 'b', name: 'Beta Task', position: 1 }),
      makeIssue({ id: 'c', name: 'Gamma Fix', position: 2 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('beta')
    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Beta Task', 'Alpha Release', 'Gamma Fix'])

    await searchInput(wrapper).setValue('')
    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Alpha Release', 'Beta Task', 'Gamma Fix'])
    for (const card of columnCards(wrapper, 'Backlog')) {
      expect(card.className).not.toContain('opacity-40')
      expect(card.className).not.toContain('outline-amber-400')
    }
    expect(api.updateIssue).not.toHaveBeenCalled()
  })

  it('searches the default sample board when no project is loaded', async () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: '' },
    })
    await flushPromises()

    await searchInput(wrapper).setValue('sample')
    // Both sample cards match, each in its own column, neither dimmed.
    expect(cardTitles(wrapper, 'To Do')).toEqual(['Sample Issue 1'])
    expect(cardTitles(wrapper, 'In Review')).toEqual(['Sample Issue 2'])
    for (const card of [...columnCards(wrapper, 'To Do'), ...columnCards(wrapper, 'In Review')]) {
      expect(card.className).toContain('outline-amber-400')
      expect(card.className).not.toContain('opacity-40')
    }

    await searchInput(wrapper).setValue('2')
    expect(columnCards(wrapper, 'To Do')[0].className).toContain('opacity-40')
    expect(columnCards(wrapper, 'In Review')[0].className).toContain('outline-amber-400')
  })

  it('dims every card and keeps the original order when nothing matches', async () => {
    mockIssues([
      makeIssue({ id: 'a', name: 'Alpha Release', position: 0 }),
      makeIssue({ id: 'b', name: 'Beta Task', position: 1 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('zzzz-no-match')

    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Alpha Release', 'Beta Task'])
    for (const card of columnCards(wrapper, 'Backlog')) {
      expect(card.className).toContain('opacity-40')
      expect(card.className).not.toContain('outline-amber-400')
    }
    expect(api.updateIssue).not.toHaveBeenCalled()
  })

  it('treats a whitespace-only query as no search', async () => {
    mockIssues([
      makeIssue({ id: 'a', name: 'Alpha Release', position: 0 }),
      makeIssue({ id: 'b', name: 'Beta Task', position: 1 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('   ')

    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Alpha Release', 'Beta Task'])
    for (const card of columnCards(wrapper, 'Backlog')) {
      expect(card.className).not.toContain('opacity-40')
      expect(card.className).not.toContain('outline-amber-400')
    }
  })

  it('matches an assignee whose last name is empty', async () => {
    mockIssues([
      makeIssue({
        id: 'a',
        name: 'Widget',
        position: 0,
        assignee: {
          id: 'u1',
          firstName: 'Cher',
          lastName: '',
          email: 'cher@example.com',
          createdAt: '',
          isSuperAdmin: false,
        },
      }),
      makeIssue({ id: 'b', name: 'Gadget', position: 1 }),
    ])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('cher')

    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Widget', 'Gadget'])
    expect(columnCards(wrapper, 'Backlog')[0].className).toContain('outline-amber-400')
  })

  it('does not crash or match when an issue has an explicit null assignee', async () => {
    mockIssues([makeIssue({ id: 'a', name: 'Unassigned Task', position: 0, assignee: null })])
    const wrapper = await mountBoard()

    await searchInput(wrapper).setValue('nobody')

    expect(cardTitles(wrapper, 'Backlog')).toEqual(['Unassigned Task'])
    expect(columnCards(wrapper, 'Backlog')[0].className).toContain('opacity-40')
    expect(columnCards(wrapper, 'Backlog')[0].className).not.toContain('outline-amber-400')
  })
})

describe('KanbanBoard.vue data loading', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getProject).mockResolvedValue(mockProject)
    vi.mocked(api.getIssues).mockResolvedValue([])
    vi.mocked(api.getTypes).mockResolvedValue([
      { id: 'type-1', projectId: 'proj-1', title: 'Bug', colourHex: 0xff0000 },
    ])
    vi.mocked(api.getProjectMembers).mockResolvedValue([])

    // Ensure native <dialog> methods work in Vitest's DOM environment
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })
  })

  it('shows a loading state while the board is being fetched', async () => {
    let resolveProject!: (value: ProjectWithColumns) => void
    vi.mocked(api.getProject).mockReturnValueOnce(
      new Promise<ProjectWithColumns>((resolve) => {
        resolveProject = resolve
      }),
    )

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })

    expect(wrapper.text()).toContain('Loading...')

    resolveProject(mockProject)
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Sprint 1')
  })

  it('surfaces an error and blocks creation when fetching types fails', async () => {
    vi.mocked(api.getTypes).mockRejectedValueOnce(new Error('Endpoint not mounted'))

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    // No fake type ids: the type list stays empty and the board shows the
    // error with a retry button.
    expect(wrapper.text()).toContain('Endpoint not mounted')
    expect(wrapper.text()).toContain('Retry')
    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('issueTypes')).toEqual([])
  })

  it('recovers after a failed types fetch when Retry is clicked', async () => {
    vi.mocked(api.getTypes)
      .mockRejectedValueOnce(new Error('Endpoint not mounted'))
      .mockResolvedValueOnce([
        { id: 'type-1', projectId: 'proj-1', title: 'Bug', colourHex: 0xff0000 },
      ])

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Endpoint not mounted')
    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('issueTypes')).toEqual([])

    const retry = wrapper.findAll('button').find((b) => b.text() === 'Retry')
    expect(retry).toBeDefined()
    await retry!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Endpoint not mounted')
    expect(wrapper.findComponent(IssueModal).props('issueTypes')).toEqual([
      expect.objectContaining({ id: 'type-1', title: 'Bug' }),
    ])
  })

  it('keeps the type list empty when the endpoint returns no types', async () => {
    vi.mocked(api.getTypes).mockResolvedValueOnce([])

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    // An empty list means the modal can never submit a fake type id.
    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('issueTypes')).toEqual([])
  })

  it('falls back to no assignees when fetching members fails', async () => {
    vi.mocked(api.getProjectMembers).mockRejectedValueOnce(new Error('Endpoint not mounted'))

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('assignees')).toEqual([])
  })

  it('fetches columns through the columns endpoint when the project has none nested', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({ ...mockProject, columns: undefined })
    vi.mocked(api.getColumns).mockResolvedValue(mockProject.columns ?? [])

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    expect(api.getColumns).toHaveBeenCalledWith('proj-1')
    const headings = wrapper
      .findAll('h2')
      .filter((h) => !h.element.closest('dialog'))
      .map((h) => h.text())
    expect(headings).toEqual(['Backlog', 'Doing', 'Done'])
  })

  it('treats columns without a position as coming first', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({
      ...mockProject,
      columns: [
        { id: 'c2', name: 'Done', projectId: 'proj-1', position: 2, createdAt: '' },
        { id: 'c-no-pos', name: 'No Position', projectId: 'proj-1', createdAt: '' },
        { id: 'c0', name: 'Backlog', projectId: 'proj-1', position: 0, createdAt: '' },
      ] as unknown as Column[],
    })

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    const headings = wrapper
      .findAll('h2')
      .filter((h) => !h.element.closest('dialog'))
      .map((h) => h.text())
    expect(headings).toEqual(['No Position', 'Backlog', 'Done'])
  })

  it('opens the create modal with the clicked column selected', async () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    // Button order: the header "New Issue +" button first, then one "+" per
    // column in display order (Backlog, Doing, Done).
    const columnAddButtons = wrapper.findAll('button[title="add_issue"]')
    await columnAddButtons[3].trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('isOpen')).toBe(true)
    expect(modal.props('defaultColumnId')).toBe('c2')
  })
})

describe('KanbanBoard.vue role permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getProject).mockResolvedValue(mockProject)
    vi.mocked(api.getIssues).mockResolvedValue([])
    vi.mocked(api.getTypes).mockResolvedValue([
      { id: 'type-1', projectId: 'proj-1', title: 'Bug', colourHex: 0xff0000 },
    ])
    vi.mocked(api.getProjectMembers).mockResolvedValue([])
  })

  const mockIssues = (issues: Issue[]) =>
    vi
      .mocked(api.getIssues)
      .mockImplementation((columnId: string) => Promise.resolve(columnId === 'c0' ? issues : []))

  it('passes the user’s role to the issue modal', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({ ...mockProject, role: 'project_manager' })

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    expect(wrapper.findComponent(IssueModal).props('role')).toBe('project_manager')
  })

  it('hides the create buttons for roles without create permission', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({ ...mockProject, role: 'developer' })

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    expect(wrapper.findAll('button[title="add_issue"]')).toHaveLength(0)
  })

  it('lets a Developer move an issue', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({ ...mockProject, role: 'developer' })
    vi.mocked(api.updateIssue).mockResolvedValue({
      ...existingIssue,
      columnId: 'c1',
      position: 0,
      blockedByIds: [],
      blocksIds: [],
    })
    mockIssues([existingIssue])

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    await wrapper.findComponent(IssueCard).trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    expect(modal.props('isOpen')).toBe(true)

    // Details are locked; only the column can change.
    const titleInput = modal.find('input[type="text"]')
    expect(titleInput.attributes('disabled')).toBeDefined()
    const assigneeSelect = modal.find('select').exists()
    expect(assigneeSelect).toBe(true)
    expect(modal.find('button').exists()).toBe(true)

    const columnSelect = modal.findAll('select').find((s) => s.find('option[value="c1"]').exists())!
    await columnSelect.setValue('c1')
    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(api.updateIssue).toHaveBeenCalledWith('issue-1', {
      columnId: 'c1',
      position: 0,
    })
  })

  it('lets a Senior Developer create, edit and delete issues', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({ ...mockProject, role: 'senior_developer' })
    mockIssues([existingIssue])

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    // Revised requirement: Senior Developers see the create controls too.
    expect(wrapper.findAll('button[title="add_issue"]')).toHaveLength(4) // header + 3 columns

    await wrapper.findComponent(IssueCard).trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    const titleInput = modal.find('input[type="text"]')
    expect(titleInput.attributes('disabled')).toBeUndefined() // can edit
    expect(modal.findAll('button').some((b) => b.text() === 'Delete')).toBe(true)
  })

  it('an Admin keeps full create controls', async () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()

    expect(wrapper.findAll('button[title="add_issue"]')).toHaveLength(4) // header + 3 columns
  })

  describe('blocker links in the modal', () => {
    const blockerIssue: Issue = {
      ...existingIssue,
      id: 'issue-2',
      name: 'Blocker Issue',
      position: 1,
    }

    /** Mounts the board with both issues in Backlog and opens the first one for editing. */
    async function openExistingIssue(links: { blockedByIds: string[]; blocksIds: string[] }) {
      vi.mocked(api.getIssues).mockImplementation((columnId: string) =>
        Promise.resolve(
          columnId === 'c0'
            ? [
                { ...existingIssue, ...links },
                { ...blockerIssue, blockedByIds: [], blocksIds: [] },
              ]
            : [],
        ),
      )
      const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
      await flushPromises()

      await wrapper.findAllComponents(IssueCard)[0].trigger('click')
      await flushPromises()
      return wrapper.findComponent(IssueModal)
    }

    it('pre-fills the pickers from the board issue', async () => {
      const modal = await openExistingIssue({ blockedByIds: ['issue-2'], blocksIds: [] })

      expect(modal.get('ul[aria-label="Blocked by"]').text()).toContain('Blocker Issue')
      expect(modal.find('ul[aria-label="Blocks"]').exists()).toBe(false)
    })

    it('sends the picked links when saving', async () => {
      vi.mocked(api.updateIssue).mockResolvedValue({
        ...existingIssue,
        blockedByIds: [],
        blocksIds: ['issue-2'],
      })
      const modal = await openExistingIssue({ blockedByIds: [], blocksIds: [] })

      await modal.get('select[aria-label="Add issue to Blocks"]').setValue('issue-2')
      await modal.find('form').trigger('submit.prevent')
      await flushPromises()

      expect(api.updateIssue).toHaveBeenCalledWith(
        'issue-1',
        expect.objectContaining({ blockedByIds: [], blocksIds: ['issue-2'] }),
      )
    })
  })
})

describe('KanbanBoard.vue modal features, assignees, and edge cases', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getProject).mockResolvedValue(mockProject)
    vi.mocked(api.getIssues).mockResolvedValue([])
    vi.mocked(api.getTypes).mockResolvedValue([
      { id: 'type-1', projectId: 'proj-1', title: 'Bug', colourHex: 0xff0000 },
      { id: 'type-2', projectId: 'proj-1', title: 'Feature', colourHex: 0x00ff00 },
    ])
    vi.mocked(api.getProjectMembers).mockResolvedValue([])

    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })
  })

  const mockIssues = (issues: Issue[]) =>
    vi
      .mocked(api.getIssues)
      .mockImplementation((columnId: string) => Promise.resolve(columnId === 'c0' ? issues : []))

  it('deletes an issue from the edit modal and refreshes the board', async () => {
    mockIssues([existingIssue])
    vi.mocked(api.deleteIssue).mockResolvedValue(undefined)

    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    await wrapper.findComponent(IssueCard).trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    const deleteBtn = modal.findAll('button').find((b) => b.text() === 'Delete')
    expect(deleteBtn).toBeDefined()

    // Simulate the issue being removed when the board refetches
    mockIssues([])
    await deleteBtn!.trigger('click')
    await flushPromises()

    expect(api.deleteIssue).toHaveBeenCalledWith('issue-1')
    expect(modal.props('isOpen')).toBe(false)
    expect(wrapper.findComponent(IssueCard).exists()).toBe(false)
  })

  it('displays an error inside the modal if deleting an issue fails', async () => {
    mockIssues([existingIssue])
    vi.mocked(api.deleteIssue).mockRejectedValueOnce(new Error('Forbidden: cannot delete'))

    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    await wrapper.findComponent(IssueCard).trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    const deleteBtn = modal.findAll('button').find((b) => b.text() === 'Delete')!
    await deleteBtn.trigger('click')
    await flushPromises()

    expect(modal.props('isOpen')).toBe(true)
    expect(modal.text()).toContain('Forbidden: cannot delete')
  })

  it('submits the selected AI tool, importance, due date, and assignee when creating an issue', async () => {
    vi.mocked(api.getProjectMembers).mockResolvedValue([
      {
        userId: 'user-42',
        firstName: 'Grace',
        lastName: 'Hopper',
        email: 'grace@example.com',
        role: 'developer',
        isOwner: false,
        addedAt: '',
      },
    ])
    vi.mocked(api.createIssue).mockResolvedValue({
      ...existingIssue,
      id: 'issue-99',
      name: 'AI Assisted Task',
      tool: 'Claude',
      importanceWeight: 'critical',
      assigneeId: 'user-42',
      blockedByIds: [],
      blocksIds: [],
    })

    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    await wrapper.find('button[title="add_issue"]').trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    await modal.find('input[type="text"]').setValue('AI Assisted Task')

    const textareas = modal.findAll('textarea')
    await textareas[0].setValue('Detailed description')
    await textareas[1].setValue('**Markdown** context')

    const toolSelect = modal
      .findAll('select')
      .find((s) => s.find('option[value="Claude"]').exists())!
    await toolSelect.setValue('Claude')

    const importanceSelect = modal
      .findAll('select')
      .find((s) => s.find('option[value="critical"]').exists())!
    await importanceSelect.setValue('critical')

    const assigneeSelect = modal
      .findAll('select')
      .find((s) => s.find('option[value="user-42"]').exists())!
    await assigneeSelect.setValue('user-42')

    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(api.createIssue).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'AI Assisted Task',
        description: 'Detailed description',
        context: '**Markdown** context',
        tool: 'Claude',
        importanceWeight: 'critical',
        assigneeId: 'user-42',
      }),
    )
  })

  it('copies full formatted issue Markdown to the clipboard and shows feedback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    mockIssues([
      {
        ...existingIssue,
        name: 'Auth Bug',
        description: 'Session expires too early',
        context: 'Check `requireAuth.ts`',
        importanceWeight: 'high',
        tool: 'Gemini',
      },
    ])

    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    await wrapper.findComponent(IssueCard).trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    const copyBtn = modal.findAll('button').find((b) => b.text().includes('Copy Markdown'))!

    expect(copyBtn.attributes('disabled')).toBeUndefined()
    await copyBtn.trigger('click')
    await flushPromises()

    expect(writeText).toHaveBeenCalledTimes(1)
    const copiedText = writeText.mock.calls[0][0] as string
    expect(copiedText).toContain('# Auth Bug')
    expect(copiedText).toContain('- **Type:** Bug')
    expect(copiedText).toContain('- **Status:** Backlog')
    expect(copiedText).toContain('- **Priority:** high')
    expect(copiedText).toContain('Session expires too early')
    expect(copiedText).toContain('Check `requireAuth.ts`')
    expect(copyBtn.text()).toContain('Copied!')
  })

  it('toggles between Write and Preview tabs for issue context Markdown', async () => {
    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    await wrapper.find('button[title="add_issue"]').trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    const contextTextarea = modal.findAll('textarea')[1]
    await contextTextarea.setValue('**Bold Note**')

    const previewBtn = modal.findAll('button').find((b) => b.text() === 'Preview')!
    await previewBtn.trigger('click')

    const previewPane = modal.find('.markdown-preview')
    expect(previewPane.exists()).toBe(true)
    expect(previewPane.html()).toContain('<strong>Bold Note</strong>')

    const writeBtn = modal.findAll('button').find((b) => b.text() === 'Write')!
    await writeBtn.trigger('click')
    expect(modal.find('.markdown-preview').exists()).toBe(false)
  })

  it('resolves assignee names from project members when issue lacks embedded assignee object', async () => {
    vi.mocked(api.getProjectMembers).mockResolvedValue([
      {
        userId: 'user-7',
        firstName: 'Bob',
        lastName: 'Jones',
        email: 'bob@example.com',
        role: 'developer',
        isOwner: false,
        addedAt: '',
      },
    ])
    mockIssues([{ ...existingIssue, assigneeId: 'user-7' }])

    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    const card = wrapper.findComponent(IssueCard)
    expect(card.props('assigneeName')).toBe('Bob Jones')
    expect(card.text()).toContain('Bob Jones')
  })

  it('shows a validation error in the modal if title is whitespace-only or types are missing', async () => {
    vi.mocked(api.getTypes).mockResolvedValueOnce([])

    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    await wrapper.find('button[title="add_issue"]').trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    await modal.find('input[type="text"]').setValue('   ')
    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(modal.text()).toContain('Issue title is required.')
    expect(api.createIssue).not.toHaveBeenCalled()

    await modal.find('input[type="text"]').setValue('Valid Title')
    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(modal.text()).toContain('Please select an issue type.')
    expect(api.createIssue).not.toHaveBeenCalled()
  })

  it('surfaces an error message in the modal when api.createIssue fails', async () => {
    vi.mocked(api.createIssue).mockRejectedValueOnce(new Error('Server validation failed'))

    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    await wrapper.find('button[title="add_issue"]').trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent(IssueModal)
    await modal.find('input[type="text"]').setValue('Failing Issue')
    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(modal.props('isOpen')).toBe(true)
    expect(modal.text()).toContain('Server validation failed')
  })

  it('refetches board data when the projectId prop changes', async () => {
    const wrapper = mount(KanbanBoard, { props: { projectId: 'proj-1' } })
    await flushPromises()

    expect(api.getProject).toHaveBeenCalledWith('proj-1')

    vi.mocked(api.getProject).mockResolvedValueOnce({
      ...mockProject,
      id: 'proj-2',
      name: 'Sprint 2',
    })

    await wrapper.setProps({ projectId: 'proj-2' })
    await flushPromises()

    expect(api.getProject).toHaveBeenCalledWith('proj-2')
    expect(wrapper.find('h1').text()).toBe('Sprint 2')
  })
})

describe('KanbanBoard.vue moving issues', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getProject).mockResolvedValue(mockProject)
    vi.mocked(api.getTypes).mockResolvedValue([
      { id: 'type-1', projectId: 'proj-1', title: 'Bug', colourHex: 0xff0000 },
    ])
    vi.mocked(api.getProjectMembers).mockResolvedValue([])

    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })
  })

  let mounted: VueWrapper<any> | undefined
  afterEach(() => {
    mounted?.unmount()
    mounted = undefined
  })

  const makeIssue = (
    id: string,
    name: string,
    columnId: string,
    position: number,
    extra: Partial<IssueWithAssignee> = {},
  ): IssueWithAssignee => ({ ...existingIssue, id, name, columnId, position, ...extra })

  /**
   * A tiny in-memory backend: getIssues reads from it and updateIssue writes to
   * it, so the refetch after every move shows what the server would return.
   */
  const useStore = (issues: IssueWithAssignee[]) => {
    const store = new Map(issues.map((i) => [i.id, { ...i }]))

    vi.mocked(api.getIssues).mockImplementation(async (columnId: string) =>
      [...store.values()].filter((i) => i.columnId === columnId).map((i) => ({ ...i })),
    )
    vi.mocked(api.updateIssue).mockImplementation(async (id, patch) => {
      const next = { ...store.get(id)!, ...(patch as Partial<IssueWithAssignee>) }
      store.set(id, next)
      return { ...next, blockedByIds: [], blocksIds: [] } as Awaited<
        ReturnType<typeof api.updateIssue>
      >
    })
    return store
  }

  // Backlog: Alpha, Bravo, Charlie · Doing: Delta · Done: (empty)
  const defaultIssues = () => [
    makeIssue('a', 'Alpha', 'c0', 0),
    makeIssue('b', 'Bravo', 'c0', 1),
    makeIssue('c', 'Charlie', 'c0', 2),
    makeIssue('d', 'Delta', 'c1', 0),
  ]

  const mountBoard = async (options: { attach?: boolean } = {}) => {
    mounted = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
      attachTo: options.attach ? document.body : undefined,
    })
    await flushPromises()
    return mounted
  }

  const columnEl = (w: VueWrapper<any>, name: string) =>
    w.findAll('.columns > div').find((c) => c.find('h2').text() === name)!

  const titlesIn = (w: VueWrapper<any>, name: string) =>
    columnEl(w, name)
      .findAll('.issue-card h3')
      .map((h) => h.text())

  const card = (w: VueWrapper<any>, id: string) => w.get(`[data-issue-id="${id}"]`)

  const drag = async (w: VueWrapper<any>, issueId: string, toColumn: string) => {
    await card(w, issueId).trigger('dragstart')
    await columnEl(w, toColumn).trigger('dragover')
    await columnEl(w, toColumn).trigger('drop')
    await flushPromises()
  }

  const press = async (w: VueWrapper<any>, issueId: string, key: string, altKey = true) => {
    await card(w, issueId).trigger('keydown', { key, altKey })
    await flushPromises()
  }

  describe('drag and drop', () => {
    it('moves a dragged issue to the end of another column', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await drag(w, 'a', 'Doing')

      expect(api.updateIssue).toHaveBeenCalledTimes(1)
      expect(api.updateIssue).toHaveBeenCalledWith('a', { columnId: 'c1', position: 1 })
      expect(titlesIn(w, 'Backlog')).toEqual(['Bravo', 'Charlie'])
      expect(titlesIn(w, 'Doing')).toEqual(['Delta', 'Alpha'])
    })

    it('gives an issue position 0 when dropped into an empty column', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await drag(w, 'b', 'Done')

      expect(api.updateIssue).toHaveBeenCalledWith('b', { columnId: 'c2', position: 0 })
      expect(titlesIn(w, 'Done')).toEqual(['Bravo'])
    })

    it('places a dropped issue after the highest position, even with gaps', async () => {
      useStore([makeIssue('a', 'Alpha', 'c0', 0), makeIssue('x', 'Xray', 'c1', 7)])
      const w = await mountBoard()

      await drag(w, 'a', 'Doing')

      expect(api.updateIssue).toHaveBeenCalledWith('a', { columnId: 'c1', position: 8 })
    })

    it('does nothing when an issue is dropped back into its own column', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await drag(w, 'a', 'Backlog')

      expect(api.updateIssue).not.toHaveBeenCalled()
      expect(titlesIn(w, 'Backlog')).toEqual(['Alpha', 'Bravo', 'Charlie'])
    })

    it('ignores a drop when no drag was started', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await columnEl(w, 'Done').trigger('drop')
      await flushPromises()

      expect(api.updateIssue).not.toHaveBeenCalled()
    })

    it('dims the dragged card and clears it when the drag ends', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await card(w, 'a').trigger('dragstart')
      expect(card(w, 'a').classes()).toContain('opacity-40')
      expect(card(w, 'b').classes()).not.toContain('opacity-40')

      await card(w, 'a').trigger('dragend')
      expect(card(w, 'a').classes()).not.toContain('opacity-40')
    })

    it('highlights the column being dragged over and clears it on drop', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await card(w, 'a').trigger('dragstart')
      await columnEl(w, 'Doing').trigger('dragover')
      expect(columnEl(w, 'Doing').classes()).toContain('border-stone-400')
      expect(columnEl(w, 'Done').classes()).not.toContain('border-stone-400')

      await columnEl(w, 'Doing').trigger('drop')
      await flushPromises()
      expect(columnEl(w, 'Doing').classes()).not.toContain('border-stone-400')
    })

    it('does not move anything if the drag was cancelled before the drop', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await card(w, 'a').trigger('dragstart')
      await card(w, 'a').trigger('dragend')
      await columnEl(w, 'Done').trigger('drop')
      await flushPromises()

      expect(api.updateIssue).not.toHaveBeenCalled()
    })

    it('lets a Developer drag issues between columns', async () => {
      vi.mocked(api.getProject).mockResolvedValue({ ...mockProject, role: 'developer' })
      useStore(defaultIssues())
      const w = await mountBoard()

      await drag(w, 'a', 'Doing')

      expect(api.updateIssue).toHaveBeenCalledWith('a', { columnId: 'c1', position: 1 })
    })

    it('puts the issue back where it was when the move fails', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      useStore(defaultIssues())
      vi.mocked(api.updateIssue).mockRejectedValueOnce(new Error('Forbidden'))
      const w = await mountBoard()
      vi.mocked(api.getIssues).mockClear()

      await drag(w, 'a', 'Doing')

      // The board refetches, and the server still has Alpha in Backlog.
      expect(api.getIssues).toHaveBeenCalled()
      expect(titlesIn(w, 'Backlog')).toEqual(['Alpha', 'Bravo', 'Charlie'])
      expect(titlesIn(w, 'Doing')).toEqual(['Delta'])
      expect(consoleError).toHaveBeenCalled()
      consoleError.mockRestore()
    })
  })

  describe('keyboard moves (Alt + arrow keys)', () => {
    it('Alt+ArrowRight moves an issue to the end of the next column', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await press(w, 'a', 'ArrowRight')

      expect(api.updateIssue).toHaveBeenCalledWith('a', { columnId: 'c1', position: 1 })
      expect(titlesIn(w, 'Backlog')).toEqual(['Bravo', 'Charlie'])
      expect(titlesIn(w, 'Doing')).toEqual(['Delta', 'Alpha'])
    })

    it('Alt+ArrowLeft moves an issue to the end of the previous column', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await press(w, 'd', 'ArrowLeft')

      expect(api.updateIssue).toHaveBeenCalledWith('d', { columnId: 'c0', position: 3 })
      expect(titlesIn(w, 'Backlog')).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
      expect(titlesIn(w, 'Doing')).toEqual([])
    })

    it('does nothing at the left and right edges of the board', async () => {
      useStore([...defaultIssues(), makeIssue('e', 'Echo', 'c2', 0)])
      const w = await mountBoard()

      await press(w, 'a', 'ArrowLeft') // already in the first column
      await press(w, 'e', 'ArrowRight') // already in the last column

      expect(api.updateIssue).not.toHaveBeenCalled()
    })

    it('Alt+ArrowDown swaps an issue with the one below it', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await press(w, 'b', 'ArrowDown')

      // Only the two issues whose positions changed are saved.
      expect(api.updateIssue).toHaveBeenCalledTimes(2)
      expect(api.updateIssue).toHaveBeenCalledWith('c', { position: 1 })
      expect(api.updateIssue).toHaveBeenCalledWith('b', { position: 2 })
      expect(titlesIn(w, 'Backlog')).toEqual(['Alpha', 'Charlie', 'Bravo'])
    })

    it('Alt+ArrowUp swaps an issue with the one above it', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await press(w, 'b', 'ArrowUp')

      expect(api.updateIssue).toHaveBeenCalledTimes(2)
      expect(api.updateIssue).toHaveBeenCalledWith('b', { position: 0 })
      expect(api.updateIssue).toHaveBeenCalledWith('a', { position: 1 })
      expect(titlesIn(w, 'Backlog')).toEqual(['Bravo', 'Alpha', 'Charlie'])
    })

    it('does nothing when moving the top issue up or the bottom issue down', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await press(w, 'a', 'ArrowUp')
      await press(w, 'c', 'ArrowDown')
      await press(w, 'd', 'ArrowUp') // only issue in its column

      expect(api.updateIssue).not.toHaveBeenCalled()
      expect(titlesIn(w, 'Backlog')).toEqual(['Alpha', 'Bravo', 'Charlie'])
    })

    it('renumbers a column with duplicate positions when reordering', async () => {
      useStore([
        makeIssue('a', 'Alpha', 'c0', 0),
        makeIssue('b', 'Bravo', 'c0', 0),
        makeIssue('c', 'Charlie', 'c0', 0),
      ])
      const w = await mountBoard()

      await press(w, 'b', 'ArrowDown')

      expect(api.updateIssue).toHaveBeenCalledWith('c', { position: 1 })
      expect(api.updateIssue).toHaveBeenCalledWith('b', { position: 2 })
      expect(api.updateIssue).not.toHaveBeenCalledWith('a', expect.anything())
      expect(titlesIn(w, 'Backlog')).toEqual(['Alpha', 'Charlie', 'Bravo'])
    })

    it('ignores arrow keys pressed without Alt', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
        await press(w, 'b', key, false)
      }

      expect(api.updateIssue).not.toHaveBeenCalled()
    })

    it('ignores other keys pressed with Alt', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      await press(w, 'b', 'Enter')
      await press(w, 'b', 'a')

      expect(api.updateIssue).not.toHaveBeenCalled()
    })

    it('prevents the browser default for Alt+arrow but not for plain arrows', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      // Alt+ArrowLeft is browser Back, so it must be cancelled.
      const withAlt = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        altKey: true,
        cancelable: true,
      })
      card(w, 'd').element.dispatchEvent(withAlt)
      expect(withAlt.defaultPrevented).toBe(true)
      await flushPromises()

      // Plain arrows keep scrolling the page as normal.
      const withoutAlt = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true })
      card(w, 'a').element.dispatchEvent(withoutAlt)
      expect(withoutAlt.defaultPrevented).toBe(false)
    })

    it('ignores Alt+arrow when focus is on something inside the card', async () => {
      useStore([
        makeIssue('a', 'Alpha', 'c0', 0, { blockedByIds: ['b'] }),
        makeIssue('b', 'Bravo', 'c0', 1),
      ])
      const w = await mountBoard()

      // The blocker icon is focusable on its own; keys there must not move the card.
      const blockerIcon = card(w, 'a').get('[aria-label^="Blocked by"]')
      await blockerIcon.trigger('keydown', { key: 'ArrowRight', altKey: true })
      await flushPromises()

      expect(api.updateIssue).not.toHaveBeenCalled()
    })

    it('ignores further key presses while a move is still saving', async () => {
      useStore(defaultIssues())
      let finish!: (value: Awaited<ReturnType<typeof api.updateIssue>>) => void
      vi.mocked(api.updateIssue).mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = resolve
          }),
      )
      const w = await mountBoard()

      await card(w, 'a').trigger('keydown', { key: 'ArrowRight', altKey: true })
      await card(w, 'b').trigger('keydown', { key: 'ArrowDown', altKey: true })

      expect(api.updateIssue).toHaveBeenCalledTimes(1)

      finish!({
        ...existingIssue,
        id: 'a',
        columnId: 'c1',
        position: 1,
        blockedByIds: [],
        blocksIds: [],
      })
      await flushPromises()
    })

    it('keeps focus on the moved card after it changes column', async () => {
      useStore(defaultIssues())
      const w = await mountBoard({ attach: true })

      ;(card(w, 'a').element as HTMLElement).focus()
      await press(w, 'a', 'ArrowRight')

      expect(titlesIn(w, 'Doing')).toEqual(['Delta', 'Alpha'])
      expect(document.activeElement?.getAttribute('data-issue-id')).toBe('a')
    })

    it('keeps focus on the moved card after reordering within a column', async () => {
      useStore(defaultIssues())
      const w = await mountBoard({ attach: true })

      ;(card(w, 'a').element as HTMLElement).focus()
      await press(w, 'a', 'ArrowDown')

      expect(titlesIn(w, 'Backlog')).toEqual(['Bravo', 'Alpha', 'Charlie'])
      expect(document.activeElement?.getAttribute('data-issue-id')).toBe('a')
    })

    it('makes every card focusable and advertises the shortcuts', async () => {
      useStore(defaultIssues())
      const w = await mountBoard()

      for (const el of w.findAll('.issue-card')) {
        expect(el.attributes('tabindex')).toBe('0')
        expect(el.attributes('aria-keyshortcuts')).toContain('Alt+ArrowRight')
      }
    })
  })
})
