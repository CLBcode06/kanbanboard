// Starts the real API router on a random free port so tests can call it with fetch.
// (server/index.ts can't be imported in tests because it starts listening on port 3001.)
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import express from 'express'
import { apiRouter } from '../routes/index.ts'
import { teamsRouter } from '../routes/teams.ts'

/** A Set-Cookie header value, e.g. "session=<token>; Path=/; HttpOnly". */
export type SetCookieValue = string

export async function startTestServer() {
  const app = express()
  app.use(express.json())
  app.use('/api', apiRouter)
  apiRouter.use('/teams', teamsRouter)

  const server = app.listen(0)
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  /**
   * Call the test server with JSON, like a browser would. Uses node:http
   * rather than fetch so requests may carry a Cookie header (fetch forbids
   * the Cookie header name). Pass `cookie` (e.g. a session cookie captured
   * from a login response) to send it with the request.
   */
  async function call(method: string, url: string, body?: unknown, cookie?: string) {
    const target = new URL(baseUrl + url)
    const payload = body === undefined ? undefined : JSON.stringify(body)

    return new Promise<{ status: number; json: any; cookies: SetCookieValue[] }>(
      (resolve, reject) => {
        const req = http.request(
          {
            hostname: target.hostname,
            port: target.port,
            path: target.pathname + target.search,
            method,
            headers: {
              ...(payload !== undefined
                ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
                : {}),
              ...(cookie ? { Cookie: cookie } : {}),
            },
          },
          (res) => {
            let text = ''
            res.setEncoding('utf8')
            res.on('data', (chunk: string) => {
              text += chunk
            })
            res.on('end', () => {
              let json: any
              try {
                json = text ? JSON.parse(text) : undefined
              } catch {
                json = undefined // e.g. Express' default HTML error page
              }
              const cookies = res.headers['set-cookie'] ?? []
              resolve({ status: res.statusCode ?? 0, json, cookies })
            })
          },
        )
        req.on('error', reject)
        if (payload !== undefined) {
          req.write(payload)
        }
        req.end()
      },
    )
  }

  return {
    get: (url: string, cookie?: string) => call('GET', url, undefined, cookie),
    post: (url: string, body?: unknown, cookie?: string) => call('POST', url, body, cookie),
    patch: (url: string, body?: unknown, cookie?: string) => call('PATCH', url, body, cookie),
    delete: (url: string, cookie?: string) => call('DELETE', url, undefined, cookie),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
