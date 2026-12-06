import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import IssueCard from '../components/IssueCard.vue'
import type { IssueWithAssignee } from '../api'

const baseIssue: IssueWithAssignee = {
  id: 'issue-1',
  name: 'Add login page',
  description: '',
  context: '',
  columnId: 'c0',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  dueDate: null,
  assigneeId: null,
  importanceWeight: 'medium',
  position: 0,
  typeId: 'type-1',
}

function render(links: Partial<Pick<IssueWithAssignee, 'blockedByIds' | 'blocksIds'>>) {
  return mount(IssueCard, { props: { issue: { ...baseIssue, ...links } } })
}

const blockedByPill = (wrapper: ReturnType<typeof render>) =>
  wrapper.findAll('span').find((span) => span.text().startsWith('⛔ Blocked by'))

const blocksPill = (wrapper: ReturnType<typeof render>) =>
  wrapper.findAll('span').find((span) => span.text().startsWith('→ Blocks'))

describe('IssueCard blocker pills', () => {
  it('shows both counts, with hover text', () => {
    const wrapper = render({ blockedByIds: ['a', 'b'], blocksIds: ['c'] })

    expect(blockedByPill(wrapper)?.text()).toBe('⛔ Blocked by 2')
    expect(blockedByPill(wrapper)?.attributes('title')).toBe('Blocked by 2 issues')
    expect(blocksPill(wrapper)?.text()).toBe('→ Blocks 1')
    expect(blocksPill(wrapper)?.attributes('title')).toBe('Blocks 1 issue')
  })

  it('shows only "Blocked by" when the issue blocks nothing', () => {
    const wrapper = render({ blockedByIds: ['a'], blocksIds: [] })

    expect(blockedByPill(wrapper)?.text()).toBe('⛔ Blocked by 1')
    expect(blocksPill(wrapper)).toBeUndefined()
  })

  it('shows only "Blocks" when nothing blocks the issue', () => {
    const wrapper = render({ blockedByIds: [], blocksIds: ['a', 'b', 'c'] })

    expect(blockedByPill(wrapper)).toBeUndefined()
    expect(blocksPill(wrapper)?.text()).toBe('→ Blocks 3')
  })

  it.each([
    ['empty', { blockedByIds: [], blocksIds: [] }],
    ['missing', {}],
  ])('shows no pills when the link lists are %s', (_, links) => {
    const wrapper = render(links)

    expect(blockedByPill(wrapper)).toBeUndefined()
    expect(blocksPill(wrapper)).toBeUndefined()
  })
})
