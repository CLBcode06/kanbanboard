
// Starts the real API router on a random free port so tests can call it with fetch.
// (server/index.ts can't be imported in tests because it starts listening on port 3001.)

import type { AddressInfo } from 'node:net'

import express from 'express'
import cookieParser from 'cookie-parser'

import { apiRouter } from '../routes/index.ts'

export async function startTestServer() {
  const app = express()

  app.use(express.json())
  app.use(cookieParser())
  app.use('/api', apiRouter)

  const server = app.listen(0)

  await new Promise<void>((resolve) => {
    server.once('listening', resolve)
  })

  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  // Store cookies between requests, just like a browser.
  const cookies = new Map<string, string>()

  /**
   * Send a request to the test server.
   * Automatically sends stored cookies and saves
   * cookies returned by the server.
   */
  async function call(method: string, url: string, body?: unknown) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    // Attach previously received cookies.
    if (cookies.size > 0) {
      headers.Cookie = [...cookies.entries()]
          .map(([name, value]) => `${name}=${value}`)
          .join('; ')
    }

    const res = await fetch(baseUrl + url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })

    // Capture the Set-Cookie response header.
    const setCookie = res.headers.get('set-cookie')

    if (setCookie) {
      const parts = setCookie.split(';')
      const cookiePair = parts[0]
      const separatorIndex = cookiePair.indexOf('=')

      if (separatorIndex !== -1) {
        const name = cookiePair.slice(0, separatorIndex).trim()
        const value = cookiePair.slice(separatorIndex + 1).trim()

        const attributes = parts.slice(1).join(';').toLowerCase()

        const maxAgeZero = /(?:^|;)\s*max-age=0(?:;|$)/.test(attributes)

        const expiresMatch = attributes.match(/(?:^|;)\s*expires=([^;]+)/)
        const expired = expiresMatch
            ? Date.parse(expiresMatch[1]) <= Date.now()
            : false

        // Remove cookies that the server has cleared.
        if (!value || maxAgeZero || expired) {
          cookies.delete(name)
        } else {
          cookies.set(name, value)
        }
      }
    }

    const text = await res.text()

    let json: any

    try {
      json = text ? JSON.parse(text) : undefined
    } catch {
      json = undefined
    }

    return {
      status: res.status,
      json,
      setCookie,
    }
  }

  return {
    get: (url: string) => call('GET', url),

    post: (url: string, body?: unknown) => call('POST', url, body),

    patch: (url: string, body?: unknown) => call('PATCH', url, body),

    delete: (url: string) => call('DELETE', url),

    // Clear stored cookies between tests when required.
    clearCookies: () => cookies.clear(),

    close: () => new Promise<void>((resolve) => {
      server.close(() => resolve())
    }),
  }
}
