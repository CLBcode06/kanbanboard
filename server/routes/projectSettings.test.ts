import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'
import { DEFAULT_PROJECT_SETTINGS, DEFAULT_USER_SETTINGS } from '../db/schema'

// Swap the real database file for an in-memory one
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startTestServer>>
let projectId: string

beforeAll(async () => {
  api = await startTestServer()
})
afterAll(() => api.close())
beforeEach(async () => {
  resetDb()

  await api.post('/api/users', {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    password: 'pw-ada'
  })

  // Project creation now requires an authenticated session (Issue #9), so
  // sign the test user in and pass the session cookie along.
  const login = await api.post('/api/auth/login', { email: 'ada@example.com', password: 'pw-ada' })
  const cookie = login.cookies[0].split(';')[0]

  const { json: project} = await api.post('/api/projects', {
    name: 'New Project',
  }, cookie);
  projectId = project.id
})

describe('PATCH /api/project-settings', () => {
  it('inserts the new settings to the table', async () => {
    const res = await api.patch(`/api/project-settings/${projectId}`, { 'test-setting': true })

    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ ...DEFAULT_PROJECT_SETTINGS, ...{ 'test-setting': true } })
  })
})

describe('GET /api/project-settings', () => {
  it('returns the default project settings when user isnt found', async () => {
    const res = await api.get(`/api/project-settings/random-id`)
    expect(res.status).toBe(200)
    expect(res.json).toMatchObject(DEFAULT_PROJECT_SETTINGS)
  })

  it('returns the user settings when user is found', async () => {
    const res = await api.get(`/api/project-settings/${projectId}`)
    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ ...DEFAULT_USER_SETTINGS, ...{ 'test-setting': true } })
  })
})
