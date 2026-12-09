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
    tool: 'Not Selected',
}

const issueNames = new Map([
    ['a', 'Login form'],
    ['b', 'DB schema'],
    ['c', 'Deploy to staging'],
])

function render(issue: Partial<IssueWithAssignee>) {
    return mount(IssueCard, { props: { issue: { ...baseIssue, ...issue }, issueNames } })
}

type Wrapper = ReturnType<typeof render>

const blockedByIcon = (wrapper: Wrapper) => wrapper.find('[aria-label^="Blocked by:"]')
const blocksIcon = (wrapper: Wrapper) => wrapper.find('[aria-label^="Blocks:"]')

/** The popover's heading and listed names. */
const popover = (icon: ReturnType<Wrapper['find']>) => {
    const tooltip = icon.get('[role="tooltip"]')
    return {
        heading: tooltip.get('p').text(),
        names: tooltip.findAll('li').map((li) => li.text()),
    }
}

describe('IssueCard blocker icons', () => {
    it('shows both icons, labelled with the linked issue names', () => {
        const wrapper = render({ blockedByIds: ['a', 'b'], blocksIds: ['c'] })

        expect(blockedByIcon(wrapper).attributes('aria-label')).toBe(
            'Blocked by: Login form, DB schema',
        )
        expect(blocksIcon(wrapper).attributes('aria-label')).toBe('Blocks: Deploy to staging')
    })

    it('lists the linked issues in each popover', () => {
        const wrapper = render({ blockedByIds: ['a', 'b'], blocksIds: ['c'] })

        expect(popover(blockedByIcon(wrapper))).toEqual({
            heading: 'Blocked by',
            names: ['Login form', 'DB schema'],
        })
        expect(popover(blocksIcon(wrapper))).toEqual({
            heading: 'Blocks',
            names: ['Deploy to staging'],
        })
    })

    it('shows only the "Blocked by" icon when the issue blocks nothing', () => {
        const wrapper = render({ blockedByIds: ['a'], blocksIds: [] })

        expect(blockedByIcon(wrapper).exists()).toBe(true)
        expect(blocksIcon(wrapper).exists()).toBe(false)
    })

    it('shows only the "Blocks" icon when nothing blocks the issue', () => {
        const wrapper = render({ blockedByIds: [], blocksIds: ['a'] })

        expect(blockedByIcon(wrapper).exists()).toBe(false)
        expect(blocksIcon(wrapper).exists()).toBe(true)
    })

    it('falls back to the ID for an issue the board has not loaded', () => {
        const wrapper = render({ blockedByIds: ['unknown-id'] })

        expect(popover(blockedByIcon(wrapper)).names).toEqual(['unknown-id'])
    })

    it.each([
        ['empty', { blockedByIds: [], blocksIds: [] }],
        ['missing', {}],
    ])('shows no icons when the link lists are %s', (_, links) => {
        const wrapper = render(links)

        expect(blockedByIcon(wrapper).exists()).toBe(false)
        expect(blocksIcon(wrapper).exists()).toBe(false)
    })

    it('places the icons to the left of the due date pill', () => {
        const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
        const wrapper = render({ blockedByIds: ['a'], blocksIds: ['c'], dueDate: tomorrow })

        const group = wrapper.get('.issue-due-pill').element.parentElement!
        const order = [...group.children].map((child) =>
            child.classList.contains('issue-due-pill') ? 'due' : child.getAttribute('aria-label'),
        )
        expect(order).toEqual(['Blocked by: Login form', 'Blocks: Deploy to staging', 'due'])
    })

    describe('stays inside the card', () => {
        /** The top row: type badge on one side, icons + due pill on the other. */
        const topRow = (wrapper: Wrapper) => wrapper.get('.issue-type-badge').element.parentElement!

        it('wraps the top row so icons and the due date move to a new line instead of squeezing', () => {
            const wrapper = render({ blockedByIds: ['a'], blocksIds: ['c'] })

            expect([...topRow(wrapper).classList]).toEqual(
                expect.arrayContaining(['flex', 'flex-wrap', 'justify-between']),
            )
        })

        it('anchors popovers to the top row, so they open just below the icons', () => {
            const wrapper = render({ blockedByIds: ['a'], blocksIds: ['c'] })

            expect(topRow(wrapper).classList).toContain('relative')
            expect(wrapper.get('article').classes()).not.toContain('relative')
            expect(blockedByIcon(wrapper).classes()).not.toContain('relative')
            expect(blocksIcon(wrapper).classes()).not.toContain('relative')
        })

        it('keeps each popover within the card edges and scrolls long lists', () => {
            const wrapper = render({ blockedByIds: ['a'], blocksIds: ['c'] })

            for (const tooltip of wrapper.findAll('[role="tooltip"]')) {
                expect(tooltip.classes()).toEqual(
                    expect.arrayContaining(['inset-x-0', 'top-full', 'max-h-[5.5rem]', 'overflow-y-auto']),
                )
            }
        })

        it('truncates long names instead of widening the popover', () => {
            const wrapper = render({ blockedByIds: ['a', 'b'] })

            for (const li of blockedByIcon(wrapper).findAll('li')) {
                expect(li.classes()).toContain('truncate')
            }
        })

        it('shows the full type label, only truncating one wider than the card', () => {
            const wrapper = render({ blockedByIds: ['a'] })
            const badge = wrapper.get('.issue-type-badge')

            expect(badge.classes()).toContain('max-w-full')
            expect(badge.classes()).not.toContain('truncate')
            expect(badge.get('span').classes()).toEqual(expect.arrayContaining(['min-w-0', 'truncate']))
        })

        it('never shrinks the icons or due date', () => {
            const wrapper = render({ blockedByIds: ['a'] })

            expect(blockedByIcon(wrapper).element.parentElement!.classList).toContain('shrink-0')
        })

        it('wraps a long unbroken title instead of overflowing', () => {
            const wrapper = render({ name: 'https://example.com/a-very-long-unbroken-url-in-a-title' })

            expect(wrapper.get('h3').classes()).toContain('wrap-anywhere')
        })
    })
})
