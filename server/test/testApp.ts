// Starts the real API router on a random free port so tests can call it with fetch.
// (server/index.ts can't be imported in tests because it starts listening on port 3001.)
import type { AddressInfo } from 'node:net'
import express from 'express'
import { apiRouter } from '../routes/index.ts'
import { teamsRouter } from '../routes/teams.ts'

export async function startTestServer() {
  const app = express()
  app.use(express.json())
  app.use('/api', apiRouter)
  apiRouter.use('/teams', teamsRouter)

  const server = app.listen(0)
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  /** fetch() against the test server, sending/receiving JSON */
  async function call(method: string, url: string, body?: unknown) {
    const res = await fetch(baseUrl + url, {
      method,
      headers: { 'Content-Type': 'application/json' },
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
    get: (url: string) => call('GET', url),
    post: (url: string, body?: unknown) => call('POST', url, body),
    patch: (url: string, body?: unknown) => call('PATCH', url, body),
    delete: (url: string) => call('DELETE', url),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
