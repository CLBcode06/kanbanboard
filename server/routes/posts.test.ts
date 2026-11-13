import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'

// Swap the real database file for an in-memory one
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startTestServer>>
let authorId: number

beforeAll(async () => {
  api = await startTestServer()
})
afterAll(() => api.close())
beforeEach(async () => {
  resetDb()
  const { json: user } = await api.post('/api/users', { name: 'Ada', email: 'ada@example.com' })
  authorId = user.id
})

async function createPost(data: Record<string, unknown> = {}) {
  return api.post('/api/posts', { title: 'Hello', authorId, ...data })
}

describe('POST /api/posts', () => {
  it('creates a post and returns it with 201', async () => {
    const res = await createPost({ body: 'First post' })

    expect(res.status).toBe(201)
    expect(res.json).toMatchObject({ title: 'Hello', body: 'First post', authorId })
    expect(res.json.id).toEqual(expect.any(Number))
    expect(res.json.createdAt).toEqual(expect.any(String))
  })

  it('defaults to an empty body and unpublished', async () => {
    const res = await createPost()

    expect(res.json.body).toBe('')
    expect(res.json.published).toBe(false)
  })

  it('shows up under its author in GET /api/users', async () => {
    await createPost({ title: 'Visible' })

    const users = (await api.get('/api/users')).json
    expect(users[0].posts).toHaveLength(1)
    expect(users[0].posts[0].title).toBe('Visible')
  })

  it.each([
    ['title is missing', { title: undefined }],
    ['title is empty', { title: '' }],
    ['authorId is missing', { authorId: undefined }],
    ['authorId is 0', { authorId: 0 }],
  ])('returns 400 when %s', async (_label, override) => {
    const res = await createPost(override)

    expect(res.status).toBe(400)
    expect(res.json).toEqual({ error: 'title and authorId are required' })
  })

  // Known gaps: the route doesn't catch these errors, so Express answers 500.
  // Turn these into real tests when the route returns a sensible 4xx.
  it.todo('returns a 4xx (not 500) when authorId does not match any user')
})

describe('PATCH /api/posts/:id', () => {
  it('publishes a post', async () => {
    const { json: post } = await createPost()

    const res = await api.patch(`/api/posts/${post.id}`, { published: true })

    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ id: post.id, title: 'Hello', published: true })
  })

  it('unpublishes a post again', async () => {
    const { json: post } = await createPost()
    await api.patch(`/api/posts/${post.id}`, { published: true })

    const res = await api.patch(`/api/posts/${post.id}`, { published: false })

    expect(res.json.published).toBe(false)
  })

  it('saves the change (visible in GET /api/users)', async () => {
    const { json: post } = await createPost()
    await api.patch(`/api/posts/${post.id}`, { published: true })

    const users = (await api.get('/api/users')).json
    expect(users[0].posts[0].published).toBe(true)
  })

  it('returns 404 when the post does not exist', async () => {
    const res = await api.patch('/api/posts/999', { published: true })

    expect(res.status).toBe(404)
    expect(res.json).toEqual({ error: 'Post not found' })
  })

  it.todo('returns 400 when "published" is missing from the body')
})

describe('DELETE /api/posts/:id', () => {
  it('deletes the post and returns 204', async () => {
    const { json: post } = await createPost()

    const res = await api.delete(`/api/posts/${post.id}`)

    expect(res.status).toBe(204)
    expect((await api.get('/api/users')).json[0].posts).toEqual([])
  })

  it('leaves the author and their other posts alone', async () => {
    const { json: keep } = await createPost({ title: 'Keep' })
    const { json: remove } = await createPost({ title: 'Remove' })

    await api.delete(`/api/posts/${remove.id}`)

    const [user] = (await api.get('/api/users')).json
    expect(user.posts.map((p: { id: number }) => p.id)).toEqual([keep.id])
  })

  it('still returns 204 when the post does not exist', async () => {
    const res = await api.delete('/api/posts/999')
    expect(res.status).toBe(204)
  })
})
