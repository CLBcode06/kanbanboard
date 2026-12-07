import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'
import { DEFAULT_USER_SETTINGS } from '../db/schema/userSettings.ts'

// Swap the real database file for an in-memory one
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startTestServer>>
let userId: string

beforeAll(async () => {
  api = await startTestServer()
})
afterAll(() => api.close())
beforeEach(async () => {
  resetDb()

  const { json: user } = await api.post('/api/users', {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    password: 'pw-ada',
  })
  userId = user.id

  const login = await api.post('/api/auth/login', {
    email: 'ada@example.com',
    password: 'pw-ada',
  })
  api.setAuthToken(login.json.token as string)
})

describe('PATCH /api/user-settings', () => {
  it('inserts the new settings to the table', async () => {
    const res = await api.patch(`/api/user-settings/${userId}`, { 'test-setting': true })

    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ ...DEFAULT_USER_SETTINGS, ...{ 'test-setting': true } })
  })
})

describe('GET /api/user-settings', () => {
  it('returns the default user settings when user isnt found', async () => {
    const res = await api.get(`/api/user-settings/random-id`)
    expect(res.status).toBe(200)
    expect(res.json).toMatchObject(DEFAULT_USER_SETTINGS)
  })

  it('returns the user settings when user is found', async () => {
    await api.patch(`/api/user-settings/${userId}`, { 'test-setting': true })

    const res = await api.get(`/api/user-settings/${userId}`)
    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ ...DEFAULT_USER_SETTINGS, 'test-setting': true })
  })
})
