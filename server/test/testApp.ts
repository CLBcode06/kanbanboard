import type { AddressInfo } from 'node:net'

import express from 'express'
import cookieParser from 'cookie-parser'

import { apiRouter } from '../routes/index.ts'
import { teamsRouter } from '../routes/teams.ts'

type CookieStore = Map<string, string>

function buildCookieHeader(cookies: CookieStore): string {
  return [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
}

function buildRequestHeaders(
  body: unknown,
  origin: string | null,
  cookies: CookieStore,
): Record<string, string> {
  const headers: Record<string, string> = {}

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (origin !== null) {
    headers.Origin = origin
  }

  if (cookies.size > 0) {
    headers.Cookie = buildCookieHeader(cookies)
  }

  return headers
}

function updateCookies(setCookie: string, cookies: CookieStore): void {
  const parts = setCookie.split(';')
  const cookiePair = parts[0]
  const separatorIndex = cookiePair.indexOf('=')

  if (separatorIndex === -1) {
    return
  }

  const name = cookiePair.slice(0, separatorIndex).trim()
  const value = cookiePair.slice(separatorIndex + 1).trim()
  const attributes = parts.slice(1).join(';').toLowerCase()

  const maxAgeZero = /(?:^|;)\s*max-age=0(?:;|$)/.test(attributes)
  const expiresMatch = attributes.match(/(?:^|;)\s*expires=([^;]+)/)
  const expired = expiresMatch ? Date.parse(expiresMatch[1]) <= Date.now() : false

  if (!value || maxAgeZero || expired) {
    cookies.delete(name)
    return
  }

  cookies.set(name, value)
}

function parseResponseBody(text: string): any {
  try {
    return text ? JSON.parse(text) : undefined
  } catch {
    return undefined
  }
}

export async function startTestServer() {
  // Ensure the test environment has a trusted frontend origin.
  process.env.APP_ORIGIN ??= 'http://localhost:5173'

  const app = express()

  app.use(express.json())
  app.use(cookieParser())
  app.use('/api', apiRouter)
  apiRouter.use('/teams', teamsRouter)

  const server = app.listen(0)

  await new Promise<void>((resolve) => {
    server.once('listening', resolve)
  })

  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  // Store cookies between requests, just like a browser.
  const cookies: CookieStore = new Map()

  /**
   * Send a request to the test server.
   *
   * Requests use the configured frontend Origin by default.
   * Pass null to omit the Origin header or another string
   * to simulate a different request origin.
   */
  async function call(
    method: string,
    url: string,
    body?: unknown,
    origin: string | null = process.env.APP_ORIGIN ?? 'http://localhost:5173',
  ) {
    const headers = buildRequestHeaders(body, origin, cookies)

    const res = await fetch(baseUrl + url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })

    // Capture the Set-Cookie response header.
    const setCookie = res.headers.get('set-cookie')

    if (setCookie) {
      updateCookies(setCookie, cookies)
    }

    const text = await res.text()
    const json = parseResponseBody(text)

    return {
      status: res.status,
      json,
      setCookie,
    }
  }

  return {
    get: (url: string, origin?: string | null) => call('GET', url, undefined, origin),

    post: (url: string, body?: unknown, origin?: string | null) => call('POST', url, body, origin),

    patch: (url: string, body?: unknown, origin?: string | null) =>
      call('PATCH', url, body, origin),

    delete: (url: string, origin?: string | null) => call('DELETE', url, undefined, origin),

    clearCookies: () => cookies.clear(),

    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
      }),
  }
}
