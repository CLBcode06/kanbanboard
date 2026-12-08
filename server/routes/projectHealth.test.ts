
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startAuthedTestServer } from '../test/authedTestApp.ts'

// Use the in-memory test database instead of the real database.
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startAuthedTestServer>>

beforeAll(async () => {
    api = await startAuthedTestServer()
})

afterAll(async () => {
    await api.close()
})

beforeEach(() => {
    resetDb()
})

const ada = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    password: 'pw-ada',
}

const grace = {
    firstName: 'Grace',
    lastName: 'Hopper',
    email: 'grace@example.com',
    password: 'pw-grace',
}

async function registerAndLogin(user: typeof ada) {
    const { json: registered } = await api.post('/api/users', user)

    const res = await api.post('/api/auth/login', {
        email: user.email,
        password: user.password,
    })

    return {
        userId: registered.id as string,
        token: res.json.token as string,
    }
}

function bearer(token: string) {
    return { Authorization: `Bearer ${token}` }
}

describe('GET /api/project-health/:projectId', () => {
    it('returns 401 when the Authorization header is missing', async () => {
        const res = await api.get(
            `/api/project-health/00000000-0000-4000-8000-000000000001`,
        )

        expect(res.status).toBe(401)
        expect(res.json).toEqual({ error: 'Authentication required' })
    })

    it('returns 400 when the project ID is not a valid UUID', async () => {
        const { token } = await registerAndLogin(ada)

        const res = await api.get(
            '/api/project-health/not-a-valid-uuid',
            bearer(token),
        )

        expect(res.status).toBe(400)
        expect(res.json).toEqual({ error: 'Invalid project ID' })
    })

    it('returns 404 when the project does not exist', async () => {
        const { token } = await registerAndLogin(ada)

        const res = await api.get(
            '/api/project-health/00000000-0000-4000-8000-000000000001',
            bearer(token),
        )

        expect(res.status).toBe(404)
        expect(res.json).toEqual({ error: 'Project not found' })
    })

    it('returns 404 when the user is not a member of the project', async () => {
        const adaAuth = await registerAndLogin(ada)
        const graceAuth = await registerAndLogin(grace)

        const { json: project } = await api.post(
            '/api/projects',
            { name: 'Ada Project' },
            bearer(adaAuth.token),
        )

        const res = await api.get(
            `/api/project-health/${project.id}`,
            bearer(graceAuth.token),
        )

        expect(res.status).toBe(404)
        expect(res.json).toEqual({ error: 'Project not found' })
    })

    it('returns not enough data when the project has no issues', async () => {
        const { token } = await registerAndLogin(ada)

        const { json: project } = await api.post(
            '/api/projects',
            { name: 'Health Test Project' },
            bearer(token),
        )

        const res = await api.get(
            `/api/project-health/${project.id}`,
            bearer(token),
        )

        expect(res.status).toBe(200)
        expect(res.json).toMatchObject({
            projectId: project.id,
            projectName: 'Health Test Project',
            score: null,
            status: 'not-enough-data',
            totalIssues: 0,
            completedIssues: 0,
            overdueIssues: 0,
            blockedIssues: 0,
            recentlyCreatedIssues: 0,
        })
    })
})
