
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mock the database so tests never open the real SQLite database.
const { findFirstMock, whereMock, selectDistinctMock } = vi.hoisted(() => ({
    findFirstMock: vi.fn(),
    whereMock: vi.fn(),
    selectDistinctMock: vi.fn(),
}))

vi.mock('../db/index.ts', () => ({
    db: {
        query: {
            projects: {
                findFirst: findFirstMock,
            },
        },
        selectDistinct: selectDistinctMock,
    },
}))

import { calculateProjectHealth } from './projectHealth.ts'

function makeIssue(id: string, overrides = {}) {
    return {
        id,
        name: `Issue ${id}`,
        description: '',
        context: '',
        columnId: 'column-1',
        createdAt: '2020-01-01T00:00:00.000Z',
        updatedAt: '2020-01-01T00:00:00.000Z',
        dueDate: null,
        assigneeId: null,
        importanceWeight: 'medium',
        position: 0,
        typeId: 'type-1',
        ...overrides,
    }
}

function makeProject(issues: ReturnType<typeof makeIssue>[], columnName = 'To Do') {
    return {
        id: 'project-1',
        name: 'Test Project',
        columns: [
            {
                id: 'column-1',
                name: columnName,
                issues,
            },
        ],
    }
}

describe('calculateProjectHealth', () => {
    beforeEach(() => {
        vi.clearAllMocks()

        whereMock.mockResolvedValue([])

        selectDistinctMock.mockReturnValue({
            from: vi.fn().mockReturnValue({
                where: whereMock,
            }),
        })
    })

    it('returns not enough data when the project has no issues', async () => {
        findFirstMock.mockResolvedValue(makeProject([]))

        const result = await calculateProjectHealth('project-1')

        expect(result).not.toBeNull()
        expect(result?.score).toBeNull()
        expect(result?.status).toBe('not-enough-data')
        expect(result?.totalIssues).toBe(0)
    })

    it('returns null when the project does not exist', async () => {
        findFirstMock.mockResolvedValue(undefined)

        const result = await calculateProjectHealth('missing-project')

        expect(result).toBeNull()
    })

    it('recognises the Done column as completed', async () => {
        findFirstMock.mockResolvedValue(
            makeProject([makeIssue('issue-1')], ' Done '),
        )

        const result = await calculateProjectHealth('project-1')

        expect(result?.completedIssues).toBe(1)
        expect(result?.score).toBe(90)
        expect(result?.status).toBe('healthy')
    })

    it('returns an At Risk status for a project scoring 50', async () => {
        findFirstMock.mockResolvedValue(
            makeProject([makeIssue('issue-1')]),
        )

        const result = await calculateProjectHealth('project-1')

        expect(result?.score).toBe(50)
        expect(result?.status).toBe('at-risk')
    })

    it('reduces the score when an issue is overdue', async () => {
        findFirstMock.mockResolvedValue(
            makeProject([
                makeIssue('issue-1', {
                    dueDate: '2000-01-01',
                }),
            ]),
        )

        const result = await calculateProjectHealth('project-1')

        expect(result?.overdueIssues).toBe(1)
        expect(result?.score).toBe(20)
        expect(result?.status).toBe('critical')
    })

    it('reduces the score when an issue is blocked', async () => {
        findFirstMock.mockResolvedValue(
            makeProject([makeIssue('issue-1')]),
        )

        whereMock.mockResolvedValue([
            { blockedId: 'issue-1' },
        ])

        const result = await calculateProjectHealth('project-1')

        expect(result?.blockedIssues).toBe(1)
        expect(result?.score).toBe(30)
        expect(result?.status).toBe('critical')
    })

    it('counts issues created within the last seven days', async () => {
        findFirstMock.mockResolvedValue(
            makeProject([
                makeIssue('issue-1', {
                    createdAt: new Date().toISOString(),
                }),
            ]),
        )

        const result = await calculateProjectHealth('project-1')

        expect(result?.recentlyCreatedIssues).toBe(1)
        expect(result?.factors.activity).toBe(10)
        expect(result?.score).toBe(60)
    })
})
