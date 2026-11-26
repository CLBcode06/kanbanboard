import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NextFunction, Request, Response } from 'express'
import { eq } from 'drizzle-orm'

// Route the adapter's database access through the in-memory test database,
// like every other route test (never touches data/app.db).
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

import {
  devAuthOnly,
  DEV_USER_EMAIL,
  isDevUserEnabled,
  isLocalHostHeader,
  isLoopbackRequest,
} from './devAuth.ts'
import { users } from '../db/schema/index.ts'

function fakeReq(overrides: { remoteAddress?: string; host?: string } = {}) {
  return {
    socket: { remoteAddress: overrides.remoteAddress },
    headers: { host: overrides.host },
  } as unknown as Request
}

function fakeRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response
}

function fakeNext() {
  return vi.fn() as unknown as NextFunction
}

describe('development-user guard', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('is disabled by default', () => {
    expect(isDevUserEnabled()).toBe(false)
  })

  it('requires the explicit opt-in flag', () => {
    vi.stubEnv('DEV_USER_ENABLED', '1')
    expect(isDevUserEnabled()).toBe(true)
  })

  it('can never be enabled in production', () => {
    vi.stubEnv('DEV_USER_ENABLED', '1')
    vi.stubEnv('NODE_ENV', 'production')
    expect(isDevUserEnabled()).toBe(false)
  })

  it('accepts loopback addresses', () => {
    expect(isLoopbackRequest(fakeReq({ remoteAddress: '127.0.0.1' }))).toBe(true)
    expect(isLoopbackRequest(fakeReq({ remoteAddress: '::1' }))).toBe(true)
    expect(isLoopbackRequest(fakeReq({ remoteAddress: '::ffff:127.0.0.1' }))).toBe(true)
  })

  it('rejects non-loopback addresses', () => {
    expect(isLoopbackRequest(fakeReq({ remoteAddress: '10.0.0.5' }))).toBe(false)
    expect(isLoopbackRequest(fakeReq({ remoteAddress: '::ffff:10.0.0.5' }))).toBe(false)
    expect(isLoopbackRequest(fakeReq({ remoteAddress: undefined }))).toBe(false)
  })

  it('accepts local Host headers', () => {
    expect(isLocalHostHeader(fakeReq({ host: 'localhost:5173' }))).toBe(true)
    expect(isLocalHostHeader(fakeReq({ host: 'localhost' }))).toBe(true)
    expect(isLocalHostHeader(fakeReq({ host: '127.0.0.1:3001' }))).toBe(true)
    expect(isLocalHostHeader(fakeReq({ host: '[::1]:3001' }))).toBe(true)
  })

  it('rejects remote Host headers', () => {
    expect(isLocalHostHeader(fakeReq({ host: 'evil.example.com' }))).toBe(false)
    expect(isLocalHostHeader(fakeReq({ host: 'localhost.evil.example.com' }))).toBe(false)
    expect(isLocalHostHeader(fakeReq({ host: undefined }))).toBe(false)
  })

  it('responds 404 while disabled, as if the route did not exist', () => {
    const res = fakeRes()
    const next = fakeNext()
    devAuthOnly(fakeReq({ remoteAddress: '127.0.0.1', host: 'localhost:5173' }), res, next)
    expect(res.status).toHaveBeenCalledWith(404)
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects non-loopback requests while enabled', () => {
    vi.stubEnv('DEV_USER_ENABLED', '1')
    const res = fakeRes()
    const next = fakeNext()
    devAuthOnly(fakeReq({ remoteAddress: '10.0.0.5', host: 'localhost:5173' }), res, next)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects requests with a remote Host header while enabled', () => {
    vi.stubEnv('DEV_USER_ENABLED', '1')
    const res = fakeRes()
    const next = fakeNext()
    devAuthOnly(fakeReq({ remoteAddress: '127.0.0.1', host: 'evil.example.com' }), res, next)
    expect(res.status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })

  it('allows local loopback requests while enabled', () => {
    vi.stubEnv('DEV_USER_ENABLED', '1')
    const res = fakeRes()
    const next = fakeNext()
    devAuthOnly(
      fakeReq({ remoteAddress: '::ffff:127.0.0.1', host: 'localhost:5173' }),
      res,
      next,
    )
    expect(next).toHaveBeenCalledOnce()
  })
})

describe('/api/dev-auth/user (integration)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // Each scenario re-evaluates the API router with a fresh module registry,
  // because the enable decision is taken once when routes/index.ts loads.
  // Both variables are stubbed explicitly so the tests do not depend on the
  // environment of the machine running them.
  async function startApiWithEnv(env: Record<string, string>) {
    vi.resetModules()
    vi.stubEnv('NODE_ENV', env.NODE_ENV ?? 'test')
    vi.stubEnv('DEV_USER_ENABLED', env.DEV_USER_ENABLED ?? '')
    const { startTestServer } = await import('../test/testApp.ts')
    return startTestServer()
  }

  it('is not mounted in normal mode (flag unset)', async () => {
    const api = await startApiWithEnv({})
    try {
      const res = await api.get('/api/dev-auth/user')
      expect(res.status).toBe(404)
    } finally {
      await api.close()
    }
  })

  it('is not mounted in production even when the flag is set', async () => {
    const api = await startApiWithEnv({ NODE_ENV: 'production', DEV_USER_ENABLED: '1' })
    try {
      const res = await api.get('/api/dev-auth/user')
      expect(res.status).toBe(404)
    } finally {
      await api.close()
    }
  })

  it('returns the same dedicated development user on every call and stores it in the database', async () => {
    const api = await startApiWithEnv({ DEV_USER_ENABLED: '1' })
    try {
      const first = await api.get('/api/dev-auth/user')
      expect(first.status).toBe(200)
      expect(typeof first.json.userId).toBe('string')

      const second = await api.get('/api/dev-auth/user')
      expect(second.status).toBe(200)
      expect(second.json.userId).toBe(first.json.userId)

      // The user must be a real row in the existing users table.
      const { db } = await import('../db/index.ts')
      const row = db.select().from(users).where(eq(users.email, DEV_USER_EMAIL)).get()
      expect(row?.id).toBe(first.json.userId)
      expect(row?.firstName).toBe('Development')
      // The password is an opaque random value, not a usable credential.
      expect(row?.password).toBeTruthy()
      expect(row?.password).not.toBe(DEV_USER_EMAIL)
    } finally {
      await api.close()
    }
  })

  it('ignores any client-provided user id', async () => {
    const api = await startApiWithEnv({ DEV_USER_ENABLED: '1' })
    try {
      const res = await api.get('/api/dev-auth/user?userId=attacker-controlled-id')
      expect(res.status).toBe(200)
      expect(res.json.userId).not.toBe('attacker-controlled-id')

      // The only route is GET /user; nothing else accepts input.
      const post = await api.post('/api/dev-auth/user', { userId: 'attacker-controlled-id' })
      expect(post.status).toBe(404)
    } finally {
      await api.close()
    }
  })

  it('lets the development user own real, persistent projects without seeing others', async () => {
    const api = await startApiWithEnv({ DEV_USER_ENABLED: '1' })
    try {
      const { json } = await api.get('/api/dev-auth/user')
      const devId = json.userId as string

      const created = await api.post('/api/projects', { name: 'Dev Board', ownerId: devId })
      expect(created.status).toBe(201)

      const list = await api.get(`/api/projects?ownerId=${encodeURIComponent(devId)}`)
      expect(list.json.map((p: { name: string }) => p.name)).toEqual(['Dev Board'])

      const others = await api.get('/api/projects?ownerId=someone-else')
      expect(others.json).toEqual([])
    } finally {
      await api.close()
    }
  })
})
