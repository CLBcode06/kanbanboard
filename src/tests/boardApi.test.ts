import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api.ts'
import { sessionToken } from '../stores/auth.ts'

// Same approach as projectsApi.test.ts: replace fetch with a fake and check what api.ts sends.
const fetchMock = vi.fn()

function respond(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  )
}

const TOKEN = 'test-session-token'

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  sessionToken.value = TOKEN // as if logged in
})
afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  sessionToken.value = null
})

/** The (url, options) the last fetch() call was made with */
function lastCall() {
  const [url, options] = fetchMock.mock.calls.at(-1)!
  return { url: url as string, options: options as RequestInit }
}

function expectSessionHeaders() {
  const headers = new Headers(lastCall().options.headers)
  expect(headers.get('Authorization')).toBe(`Bearer ${TOKEN}`)
  expect(headers.get('Content-Type')).toBe('application/json')
}

const PROJECT_ID = 'project-1'
const COLUMN_ID = 'column-1'
const ISSUE_ID = 'issue-1'

describe('board requests', () => {
  it('getProject: GET /api/projects/:projectId with the session token', async () => {
    const project = { id: PROJECT_ID, name: 'Sprint 1' }
    respond(200, project)

    const result = await api.getProject(PROJECT_ID)

    expect(result).toEqual(project)
    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}`)
    expect(lastCall().options.method).toBeUndefined() // plain GET
    expectSessionHeaders()
  })

  it('getColumns: GET /api/columns/:projectId', async () => {
    const columns = [{ id: COLUMN_ID, name: 'To Do', projectId: PROJECT_ID, position: 0 }]
    respond(200, columns)

    const result = await api.getColumns(PROJECT_ID)

    expect(result).toEqual(columns)
    expect(lastCall().url).toBe(`/api/columns/${PROJECT_ID}`)
    expectSessionHeaders()
  })

  it('getIssues: GET /api/issues/:columnId', async () => {
    const issues = [
      { id: ISSUE_ID, name: 'Fix login', columnId: COLUMN_ID, assignee: null },
    ]
    respond(200, issues)

    const result = await api.getIssues(COLUMN_ID)

    expect(result).toEqual(issues)
    expect(lastCall().url).toBe(`/api/issues/${COLUMN_ID}`)
    expectSessionHeaders()
  })

  it('getTypes: GET /api/types/:projectId', async () => {
    respond(200, [{ id: 'type-1', title: 'Bug', projectId: PROJECT_ID }])

    await api.getTypes(PROJECT_ID)

    expect(lastCall().url).toBe(`/api/types/${PROJECT_ID}`)
    expectSessionHeaders()
  })

  it('getProjectMembers: GET /api/projects/:projectId/members', async () => {
    respond(200, [{ id: 'user-1', name: 'Ada Lovelace' }])

    const result = await api.getProjectMembers(PROJECT_ID)

    expect(result).toEqual([{ id: 'user-1', name: 'Ada Lovelace' }])
    expect(lastCall().url).toBe(`/api/projects/${PROJECT_ID}/members`)
    expectSessionHeaders()
  })

  it('createIssue: POST /api/issues with the board fields', async () => {
    respond(201, { id: ISSUE_ID, name: 'New card' })

    await api.createIssue({
      name: 'New card',
      description: 'A new card',
      context: '',
      columnId: COLUMN_ID,
      typeId: 'type-1',
    })

    expect(lastCall().url).toBe('/api/issues')
    expect(lastCall().options.method).toBe('POST')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({
      name: 'New card',
      description: 'A new card',
      context: '',
      columnId: COLUMN_ID,
      typeId: 'type-1',
    })
    expectSessionHeaders()
  })

  it('updateIssue: PATCH /api/issues/:issueId with only the changed fields', async () => {
    respond(200, { id: ISSUE_ID, name: 'Renamed' })

    await api.updateIssue(ISSUE_ID, { name: 'Renamed' })

    expect(lastCall().url).toBe(`/api/issues/${ISSUE_ID}`)
    expect(lastCall().options.method).toBe('PATCH')
    expect(JSON.parse(lastCall().options.body as string)).toEqual({ name: 'Renamed' })
    expectSessionHeaders()
  })

  it('deleteIssue: DELETE /api/issues/:issueId resolves undefined on 204', async () => {
    respond(204)

    await expect(api.deleteIssue(ISSUE_ID)).resolves.toBeUndefined()

    expect(lastCall().url).toBe(`/api/issues/${ISSUE_ID}`)
    expect(lastCall().options.method).toBe('DELETE')
    expectSessionHeaders()
  })
})
