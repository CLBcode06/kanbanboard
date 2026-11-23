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
beforeEach(() => {
  resetDb()

  //TODO: create test project
  projectId = 'example-project'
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
