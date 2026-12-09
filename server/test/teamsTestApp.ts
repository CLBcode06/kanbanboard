import type { AddressInfo } from 'node:net'
import express from 'express'
import { apiRouter } from '../routes/index.ts'
import { createSession } from '../utils/session.ts'

export async function startTeamsTestServer() {
  const app = express()
  app.use(express.json())
  app.use('/api', apiRouter)

  const server = app.listen(0)
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  async function call(method: string, url: string, body?: unknown, actingUserId?: string) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    // Log the acting user in for this request: create a real session and send its
    // token, exactly like the frontend does after login.
    if (actingUserId) headers.Authorization = `Bearer ${createSession(actingUserId)}`

    const res = await fetch(baseUrl + url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    let json: any
    try {
      json = text ? JSON.parse(text) : undefined
    } catch {
      json = undefined
    }
    return { status: res.status, json }
  }

  return {
    get: (url: string, actingUserId?: string) => call('GET', url, undefined, actingUserId),
    post: (url: string, body?: unknown, actingUserId?: string) =>
      call('POST', url, body, actingUserId),
    patch: (url: string, body?: unknown, actingUserId?: string) =>
      call('PATCH', url, body, actingUserId),
    delete: (url: string, actingUserId?: string) => call('DELETE', url, undefined, actingUserId),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
