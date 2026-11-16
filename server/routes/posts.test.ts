
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

// Replace the real database with the in-memory test database.
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'

let api: Awaited<ReturnType<typeof startTestServer>>

beforeAll(async () => {
  api = await startTestServer()
})

afterAll(async () => {
  await api.close()
})

beforeEach(() => {
  resetDb()
  api.clearCookies()
})

describe('POST /api/posts', () => {
  it('rejects post creation without authentication', async () => {
    const response = await api.post('/api/posts', {
      title: 'Hello',
      body: 'First post',
      authorId: '00000000-0000-0000-0000-000000000000',
    })

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Post creation is unavailable until authentication is implemented',
    })
  })

  it('rejects post creation even when the request body is empty', async () => {
    const response = await api.post('/api/posts', {})

    expect(response.status).toBe(403)
  })
})

describe('PATCH /api/posts/:id', () => {
  it('rejects post updates without authentication', async () => {
    const response = await api.patch('/api/posts/1', {
      published: true,
    })

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Post updates are unavailable until authentication is implemented',
    })
  })

  it('rejects post updates even when the request body is empty', async () => {
    const response = await api.patch('/api/posts/1', {})

    expect(response.status).toBe(403)
  })
})

describe('DELETE /api/posts/:id', () => {
  it('rejects post deletion without authentication', async () => {
    const response = await api.delete('/api/posts/1')

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Post deletion is unavailable until authentication is implemented',
    })
  })
})

// ========================================
// TRUSTED ORIGIN VALIDATION
// ========================================

describe('Trusted Origin validation', () => {
  it.each([
    [
      'creation',
      () => api.post('/api/posts', {
        title: 'Hello',
        body: 'First post',
      }, 'https://evil.example'),
    ],
    [
      'updates',
      () => api.patch('/api/posts/1', {
        published: true,
      }, 'https://evil.example'),
    ],
    [
      'deletion',
      () => api.delete('/api/posts/1', 'https://evil.example'),
    ],
  ])('rejects post %s requests from an untrusted origin', async (_label, makeRequest) => {
    const response = await makeRequest()

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Request origin is not permitted',
    })
  })

  it.each([
    [
      'creation',
      () => api.post('/api/posts', {}, null),
    ],
    [
      'updates',
      () => api.patch('/api/posts/1', {}, null),
    ],
    [
      'deletion',
      () => api.delete('/api/posts/1', null),
    ],
  ])('rejects post %s requests without an Origin header', async (_label, makeRequest) => {
    const response = await makeRequest()

    expect(response.status).toBe(403)
    expect(response.json).toEqual({
      error: 'Request origin could not be verified',
    })
  })
})
