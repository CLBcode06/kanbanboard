import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import IssueModal from '../components/IssueModal.vue'
import { api } from '../api'
import type { Issue } from '../../server/db/schema/issues'
import type { Type } from '../../server/db/schema/types'
import type { ColumnWithIssues } from '../components/kanbanBoard'
import DOMPurify from 'dompurify'

vi.mock('../api', () => ({
  api: {
    createIssue: vi.fn(),
    updateIssue: vi.fn(),
    deleteIssue: vi.fn(),
  },
}))

const mockTypes: Type[] = [
  { id: 'type-1', title: 'Task', colourHex: 0x3b82f6, projectId: 'proj-1' },
  { id: 'type-2', title: 'Bug', colourHex: 0xef4444, projectId: 'proj-1' },
]

const baseIssue = {
  id: 'issue-1',
  name: 'Existing Issue',
  description: 'Existing description',
  context: '**Bold context**',
  columnId: 'col-1',
  typeId: 'type-1',
  importanceWeight: 'high' as const,
  assigneeId: 'user-1',
  dueDate: '2026-12-20T14:30:00.000Z',
  tool: 'Gemini' as const,
  position: 1,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-05T15:45:00.000Z',
  blockedByIds: [] as string[],
  blocksIds: [] as string[],
}

const mockColumns: ColumnWithIssues[] = [
  {
    id: 'col-1',
    name: 'To Do',
    projectId: 'proj-1',
    position: 0,
    createdAt: '2026-12-01T00:00:00.000Z',
    issues: [
      { ...baseIssue, blockedByIds: ['issue-2'], blocksIds: [] },
      {
        ...baseIssue,
        id: 'issue-2',
        name: 'Blocker Issue',
        position: 2,
        blockedByIds: [],
        blocksIds: ['issue-1'],
      },
    ],
  },
  {
    id: 'col-2',
    name: 'Done',
    projectId: 'proj-1',
    position: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    issues: [],
  },
]

const mockAssignees = [
  { id: 'user-1', name: 'Ada Lovelace' },
  { id: 'user-2', name: 'Grace Hopper' },
]

function mountModal(overrideProps: Record<string, unknown> = {}) {
  return mount(IssueModal, {
    props: {
      isOpen: false,
      columns: mockColumns,
      issueTypes: mockTypes,
      assignees: mockAssignees,
      defaultColumnId: 'col-1',
      issue: null,
      role: 'admin',
      ...overrideProps,
    },
    global: {
      stubs: {
        IssueLinkPicker: {
          props: ['modelValue', 'label', 'options', 'disabled'],
          emits: ['update:modelValue'],
          template: `<div class="issue-link-picker-stub" :data-label="label" :data-disabled="disabled">
            <span class="options-count">{{ options.length }}</span>
          </div>`,
        },
      },
    },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()

  // JSDOM does not implement HTMLDialogElement.showModal / close
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('IssueModal.vue', () => {
  describe('opening, closing, and pre-filling', () => {
    it('opens in create mode with default values and calls showModal()', async () => {
      const wrapper = mountModal({ isOpen: false })
      await wrapper.setProps({ isOpen: true })

      expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled()
      expect(wrapper.find('h2').text()).toBe('New Issue')
      expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe('')
      expect((wrapper.findAll('select')[0].element as HTMLSelectElement).value).toBe('Not Selected')
      expect((wrapper.findAll('select')[1].element as HTMLSelectElement).value).toBe('col-1')
      expect((wrapper.findAll('select')[2].element as HTMLSelectElement).value).toBe('type-1')
      expect((wrapper.findAll('select')[3].element as HTMLSelectElement).value).toBe('medium')
      expect(wrapper.find('button[type="submit"]').text()).toBe('Create Issue')
    })

    it('opens in edit mode and populates all fields including formatted updatedAt and blocker links', async () => {
      const wrapper = mountModal({ isOpen: false, issue: baseIssue })
      await wrapper.setProps({ isOpen: true })

      expect(wrapper.find('h2').text()).toBe('Edit Issue')
      expect(wrapper.text()).toContain('Last updated')
      expect((wrapper.find('input[type="text"]').element as HTMLInputElement).value).toBe(
        'Existing Issue',
      )
      expect((wrapper.findAll('textarea')[0].element as HTMLTextAreaElement).value).toBe(
        'Existing description',
      )
      expect((wrapper.findAll('textarea')[1].element as HTMLTextAreaElement).value).toBe(
        '**Bold context**',
      )
      expect((wrapper.findAll('select')[0].element as HTMLSelectElement).value).toBe('Gemini')
      expect((wrapper.findAll('select')[3].element as HTMLSelectElement).value).toBe('high')
      expect(
        (wrapper.find('input[type="datetime-local"]').element as HTMLInputElement).value,
      ).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
      expect((wrapper.findAll('select')[4].element as HTMLSelectElement).value).toBe('user-1')
      expect(wrapper.find('button[type="submit"]').text()).toBe('Save Changes')
    })

    it('handles invalid updatedAt and dueDate strings gracefully', async () => {
      const badDateIssue: Issue = {
        ...baseIssue,
        dueDate: 'not-a-valid-date',
        updatedAt: 'invalid-timestamp',
      }
      const wrapper = mountModal({ isOpen: false, issue: badDateIssue })
      await wrapper.setProps({ isOpen: true })

      expect(wrapper.text()).toContain('Last updated invalid-timestamp')
      expect((wrapper.find('input[type="datetime-local"]').element as HTMLInputElement).value).toBe(
        '',
      )
    })

    it('syncs default typeId if issueTypes load after modal opens in create mode', async () => {
      const wrapper = mountModal({ isOpen: false, issueTypes: [] })
      await wrapper.setProps({ isOpen: true })

      expect((wrapper.findAll('select')[2].element as HTMLSelectElement).value).toBe('')

      await wrapper.setProps({ issueTypes: mockTypes })
      expect((wrapper.findAll('select')[2].element as HTMLSelectElement).value).toBe('type-1')
    })

    it('calls dialog.close() when isOpen becomes false and emits close on Cancel / X / backdrop click', async () => {
      const wrapper = mountModal({ isOpen: false })
      await wrapper.setProps({ isOpen: true })

      // Click X button
      await wrapper.find('button[type="button"]').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)

      // Click Cancel button
      const cancelBtn = wrapper.findAll('button').find((b) => b.text() === 'Cancel')!
      await cancelBtn.trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(2)

      // Click backdrop (<dialog>)
      await wrapper.find('dialog').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(3)

      // Close via prop
      await wrapper.setProps({ isOpen: false })
      expect(HTMLDialogElement.prototype.close).toHaveBeenCalled()
    })
  })

  describe('Markdown context preview and copy to clipboard', () => {
    it('toggles between Write and Preview tabs and renders sanitized HTML or empty fallback', async () => {
      const wrapper = mountModal({ isOpen: false })
      await wrapper.setProps({ isOpen: true })

      const writeBtn = wrapper.findAll('button').find((b) => b.text() === 'Write')!
      const previewBtn = wrapper.findAll('button').find((b) => b.text() === 'Preview')!

      // Empty context preview
      await previewBtn.trigger('click')
      expect(wrapper.find('.markdown-preview').html()).toContain('Nothing to preview')

      const sanitizeSpy = vi.spyOn(DOMPurify, 'sanitize')

      // Switch back to Write, add Markdown, and preview
      await writeBtn.trigger('click')
      await wrapper.findAll('textarea')[1].setValue('**Hello** [Link](https://example.com)')
      await previewBtn.trigger('click')

      const previewHtml = wrapper.find('.markdown-preview').html()
      expect(sanitizeSpy).toHaveBeenCalled()
      expect(previewHtml).toContain('<strong>Hello</strong>')
      expect(previewHtml).toContain('<a href="https://example.com">Link</a>')
    })

    it('copies formatted Markdown to clipboard and resets Copied! state after 2 seconds', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      })

      const wrapper = mountModal({ isOpen: false })
      await wrapper.setProps({ isOpen: true })

      const copyBtn = wrapper.find('button[title="Copy full issue details as Markdown"]')
      expect((copyBtn.element as HTMLButtonElement).disabled).toBe(true)

      await wrapper.find('input[type="text"]').setValue('API Integration')
      await wrapper.findAll('textarea')[0].setValue('Connect endpoints')
      await wrapper.findAll('textarea')[1].setValue('Use Bearer token')

      expect((copyBtn.element as HTMLButtonElement).disabled).toBe(false)
      await copyBtn.trigger('click')
      await flushPromises()

      expect(writeText).toHaveBeenCalledWith(
        [
          '# API Integration',
          '',
          '- **Type:** Task',
          '- **Status:** To Do',
          '- **Priority:** medium',
          '',
          '## Description',
          'Connect endpoints',
          '',
          '## Context',
          'Use Bearer token',
        ].join('\n'),
      )
      expect(copyBtn.text()).toContain('Copied!')

      vi.advanceTimersByTime(2000)
      await flushPromises()
      expect(copyBtn.text()).toContain('Copy Markdown')
    })

    it('uses fallback descriptions in copied Markdown when description and context are blank', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      })

      const wrapper = mountModal({ isOpen: false, defaultColumnId: 'non-existent-col' })
      await wrapper.setProps({ isOpen: true })

      await wrapper.find('input[type="text"]').setValue('Minimal Issue')
      await wrapper.find('button[title="Copy full issue details as Markdown"]').trigger('click')
      await flushPromises()

      expect(writeText).toHaveBeenCalledWith(
        [
          '# Minimal Issue',
          '',
          '- **Type:** Task',
          '- **Priority:** medium',
          '',
          '## Description',
          '_No description provided._',
          '',
          '## Context',
          '_No context provided._',
        ].join('\n'),
      )
    })
  })

  describe('form validation, submission, and position calculation', () => {
    it('shows validation errors when title is whitespace or issueType is missing', async () => {
      const wrapper = mountModal({ isOpen: false, issueTypes: [] })
      await wrapper.setProps({ isOpen: true })

      // Whitespace-only title
      await wrapper.find('input[type="text"]').setValue('   ')
      await wrapper.find('form').trigger('submit')
      expect(wrapper.text()).toContain('Issue title is required.')
      expect(api.createIssue).not.toHaveBeenCalled()

      // Valid title, missing typeId
      await wrapper.find('input[type="text"]').setValue('Valid Title')
      await wrapper.find('form').trigger('submit')
      expect(wrapper.text()).toContain('Please select an issue type.')
      expect(api.createIssue).not.toHaveBeenCalled()
    })

    it('creates a new issue with next position in target column and emits saved + close', async () => {
      const created = { ...baseIssue, id: 'issue-99', name: 'New Task', position: 3 }
      vi.mocked(api.createIssue).mockResolvedValue(created)

      const wrapper = mountModal({ isOpen: false })
      await wrapper.setProps({ isOpen: true })

      await wrapper.find('input[type="text"]').setValue('  New Task  ')
      await wrapper.findAll('textarea')[0].setValue('  Details  ')
      await wrapper.findAll('textarea')[1].setValue('  Notes  ')
      await wrapper.findAll('select')[0].setValue('Claude')
      await wrapper.findAll('select')[2].setValue('type-2')
      await wrapper.findAll('select')[3].setValue('critical')
      await wrapper.find('input[type="datetime-local"]').setValue('2026-12-25T09:00')
      await wrapper.findAll('select')[4].setValue('user-2')

      await wrapper.find('form').trigger('submit')
      await flushPromises()

      // col-1 has max position 2 -> next position should be 3
      expect(api.createIssue).toHaveBeenCalledWith({
        name: 'New Task',
        description: 'Details',
        context: 'Notes',
        columnId: 'col-1',
        typeId: 'type-2',
        importanceWeight: 'critical',
        dueDate: new Date('2026-12-25T09:00').toISOString(),
        assigneeId: 'user-2',
        blockedByIds: [],
        blocksIds: [],
        tool: 'Claude',
        position: 3,
      })
      expect(wrapper.emitted('saved')?.[0]).toEqual([created])
      expect(wrapper.emitted('close')).toHaveLength(1)
    })

    it('calculates position 0 when creating an issue in an empty column', async () => {
      vi.mocked(api.createIssue).mockResolvedValue({ ...baseIssue, columnId: 'col-2', position: 0 })

      const wrapper = mountModal({ isOpen: false, defaultColumnId: 'col-2' })
      await wrapper.setProps({ isOpen: true })

      await wrapper.find('input[type="text"]').setValue('First in Done')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(api.createIssue).toHaveBeenCalledWith(
        expect.objectContaining({ columnId: 'col-2', position: 0 }),
      )
    })

    it('updates an existing issue and displays API errors when save fails', async () => {
      vi.mocked(api.updateIssue).mockRejectedValueOnce(new Error('Network failure'))

      const wrapper = mountModal({ isOpen: false, issue: baseIssue })
      await wrapper.setProps({ isOpen: true })

      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(wrapper.text()).toContain('Network failure')

      // Non-Error rejection fallback
      vi.mocked(api.updateIssue).mockRejectedValueOnce('unknown error')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(wrapper.text()).toContain('Failed to save issue')

      // Successful update
      const updated = { ...baseIssue, name: 'Updated Issue' }
      vi.mocked(api.updateIssue).mockResolvedValueOnce(updated)
      await wrapper.find('input[type="text"]').setValue('Updated Issue')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(api.updateIssue).toHaveBeenLastCalledWith(
        'issue-1',
        expect.objectContaining({
          name: 'Updated Issue',
          blockedByIds: ['issue-2'],
          blocksIds: [],
        }),
      )
      expect(wrapper.emitted('saved')?.[0]).toEqual([updated])
      expect(wrapper.emitted('close')).toHaveLength(1)
    })
  })

  describe('role permissions and deletion', () => {
    it('restricts developer role in edit mode to only moving columns and keeps current position if column unchanged', async () => {
      const moved = { ...baseIssue, columnId: 'col-2', position: 0 }
      vi.mocked(api.updateIssue).mockResolvedValue(moved)

      const wrapper = mountModal({ isOpen: false, issue: baseIssue, role: 'developer' })
      await wrapper.setProps({ isOpen: true })

      // Title, description, tool, type, importance, due date, assignee are disabled; column select is enabled
      expect((wrapper.find('input[type="text"]').element as HTMLInputElement).disabled).toBe(true)
      expect((wrapper.findAll('select')[0].element as HTMLSelectElement).disabled).toBe(true) // tool
      expect((wrapper.findAll('select')[1].element as HTMLSelectElement).disabled).toBe(false) // column
      expect((wrapper.findAll('select')[4].element as HTMLSelectElement).disabled).toBe(true) // assignee
      expect(wrapper.findAll('button').some((b) => b.text() === 'Delete')).toBe(false)

      // Submit without changing column -> keeps issue.position (1)
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(api.updateIssue).toHaveBeenCalledWith('issue-1', {
        columnId: 'col-1',
        position: 1,
      })

      // Change column to col-2 (empty) -> position 0
      await wrapper.findAll('select')[1].setValue('col-2')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(api.updateIssue).toHaveBeenLastCalledWith('issue-1', {
        columnId: 'col-2',
        position: 0,
      })
    })

    it('deletes an issue when permitted and handles delete errors', async () => {
      vi.mocked(api.deleteIssue).mockRejectedValueOnce(new Error('Forbidden'))

      const wrapper = mountModal({ isOpen: false, issue: baseIssue, role: 'admin' })
      await wrapper.setProps({ isOpen: true })

      const deleteBtn = wrapper.findAll('button').find((b) => b.text() === 'Delete')!
      await deleteBtn.trigger('click')
      await flushPromises()
      expect(wrapper.text()).toContain('Forbidden')

      // Non-Error rejection fallback
      vi.mocked(api.deleteIssue).mockRejectedValueOnce('fail')
      await deleteBtn.trigger('click')
      await flushPromises()
      expect(wrapper.text()).toContain('Failed to delete issue')

      // Successful delete
      vi.mocked(api.deleteIssue).mockResolvedValueOnce(undefined)
      await deleteBtn.trigger('click')
      await flushPromises()

      expect(api.deleteIssue).toHaveBeenCalledWith('issue-1')
      expect(wrapper.emitted('deleted')?.[0]).toEqual(['issue-1'])
      expect(wrapper.emitted('saved')?.[0]).toEqual([baseIssue])
      expect(wrapper.emitted('close')).toHaveLength(1)
    })
  })
})
