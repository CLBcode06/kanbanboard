import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import KanbanBoard from '../components/KanbanBoard.vue'
import IssueModal from '../components/IssueModal.vue'
import IssueCard from '../components/IssueCard.vue'
import type { Issue } from '../../server/db/schema/issues'
import { api } from '../api'

vi.mock('../api', () => ({
  api: {
    getProject: vi.fn(),
    getTypes: vi.fn(),
    getProjectMembers: vi.fn(),
    getIssues: vi.fn(),
    createIssue: vi.fn(),
    updateIssue: vi.fn(),
    deleteIssue: vi.fn(),
  },
}))

const mockProject = {
  id: 'proj-1',
  name: 'Sprint 1',
  ownerId: '1',
  createdAt: '',
  updatedAt: '',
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

    vi.mocked(api.getIssues).mockImplementation(async (columnId: string) =>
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
    )

    await modal.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(api.createIssue).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'New Modal Issue',
        description: 'Created from test',
        columnId: 'c0',
      }),
    )
    expect(modal.props('isOpen')).toBe(false)
    expect(wrapper.text()).toContain('New Modal Issue')
  })

  it('opens the modal in edit mode when an IssueCard is clicked and saves changes', async () => {
    vi.mocked(api.getIssues).mockImplementation(async (columnId: string) =>
      columnId === 'c0' ? [existingIssue] : [],
    )
    vi.mocked(api.updateIssue).mockResolvedValue({
      ...existingIssue,
      name: 'Updated Task Title',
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

    vi.mocked(api.getIssues).mockImplementation(async (columnId: string) =>
      columnId === 'c0' ? [{ ...existingIssue, name: 'Updated Task Title' }] : [],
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
    vi.mocked(api.getIssues).mockImplementation(async (columnId: string) =>
      columnId === 'c0' ? [existingIssue] : [],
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

  type TestIssue = Issue & {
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
    vi.mocked(api.getIssues).mockImplementation(async (columnId: string) =>
      columnId === 'c0' ? issues : [],
    )

  const mountBoard = async () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    })
    await flushPromises()
    return wrapper
  }

  const searchInput = (wrapper: VueWrapper) =>
    wrapper.find('input[aria-label="Search issues"]')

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

    expect(cardTitles(wrapper, 'Backlog')).toEqual([
      'Alpha Release',
      'Alpha Triage',
      'Beta Task',
    ])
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
    vi.mocked(api.getIssues).mockImplementation(async (columnId: string) => {
      if (columnId === 'c0') {
        return [
          makeIssue({ id: 'a', name: 'Plain One', columnId: 'c0', position: 0 }),
          makeIssue({ id: 'b', name: 'Zebra Fix', columnId: 'c0', position: 1 }),
        ]
      }
      if (columnId === 'c1') {
        return [
          makeIssue({ id: 'c', name: 'Zebra Tune', columnId: 'c1', position: 0 }),
          makeIssue({ id: 'd', name: 'Plain Two', columnId: 'c1', position: 1 }),
        ]
      }
      return []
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
    expect(cardTitles(wrapper, 'Backlog')).toEqual([
      'Beta Task',
      'Alpha Release',
      'Gamma Fix',
    ])

    await searchInput(wrapper).setValue('')
    expect(cardTitles(wrapper, 'Backlog')).toEqual([
      'Alpha Release',
      'Beta Task',
      'Gamma Fix',
    ])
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
    for (const card of [
      ...columnCards(wrapper, 'To Do'),
      ...columnCards(wrapper, 'In Review'),
    ]) {
      expect(card.className).toContain('outline-amber-400')
      expect(card.className).not.toContain('opacity-40')
    }

    await searchInput(wrapper).setValue('2')
    expect(columnCards(wrapper, 'To Do')[0].className).toContain('opacity-40')
    expect(columnCards(wrapper, 'In Review')[0].className).toContain('outline-amber-400')
  })
})
