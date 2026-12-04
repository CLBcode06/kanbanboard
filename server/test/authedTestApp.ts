// Test-only replacement for the project API tests (Issue #9).
// Same idea as testApp.ts, but call() accepts optional request headers so
// tests can send `Authorization: Bearer <token>` exactly like the frontend.
import type { AddressInfo } from 'node:net'
import express from 'express'
import { apiRouter } from '../routes/index.ts'

export async function startAuthedTestServer() {
  const app = express()
  app.use(express.json())
  app.use('/api', apiRouter)

  const server = app.listen(0)
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  // Optional default Authorization header so every request from a test file
  // is authenticated. Explicit per-call headers take precedence.
  let authToken: string | undefined

  async function call(
    method: string,
    url: string,
    body?: unknown,
    headers?: Record<string, string>,
  ) {
    const res = await fetch(baseUrl + url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    let json: any
    try {
      json = text ? JSON.parse(text) : undefined
    } catch {
      json = undefined // e.g. Express' default HTML error page
    }
    return { status: res.status, json }
  }

  return {
    setAuthToken: (token: string | undefined) => {
      authToken = token
    },
    get: (url: string, headers?: Record<string, string>) => call('GET', url, undefined, headers),
    post: (url: string, body?: unknown, headers?: Record<string, string>) =>
      call('POST', url, body, headers),
    patch: (url: string, body?: unknown, headers?: Record<string, string>) =>
      call('PATCH', url, body, headers),
    delete: (url: string, headers?: Record<string, string>) =>
      call('DELETE', url, undefined, headers),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
