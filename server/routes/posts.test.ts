
import { randomUUID } from 'node:crypto'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { resetDb } from '../test/testDb.ts'
import { startTestServer } from '../test/testApp.ts'

// Replace the real database with the in-memory test database.
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

let api: Awaited<ReturnType<typeof startTestServer>>
let authorId: string

beforeAll(async () => {
  api = await startTestServer()
})

afterAll(async () => {
  await api.close()
})

beforeEach(async () => {
  resetDb()

  const response = await api.post('/api/users', {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    password: 'Password123!',
  })

  expect(response.status).toBe(201)
  expect(response.json.user.id).toEqual(expect.any(String))

  authorId = response.json.user.id
})

async function createPost(data: Record<string, unknown> = {}) {
  return api.post('/api/posts', {
    title: 'Hello',
    authorId,
    ...data,
  })
}

describe('POST /api/posts', () => {
  it('creates a post and returns it with 201', async () => {
    const response = await createPost({ body: 'First post' })

    expect(response.status).toBe(201)
    expect(response.json).toMatchObject({
      title: 'Hello',
      body: 'First post',
      authorId,
    })

    expect(response.json.id).toEqual(expect.any(Number))
    expect(response.json.createdAt).toEqual(expect.any(String))
  })

  it('defaults to an empty body and unpublished', async () => {
    const response = await createPost()

    expect(response.status).toBe(201)
    expect(response.json.body).toBe('')
    expect(response.json.published).toBe(false)
  })

  it('shows up under its author in GET /api/users', async () => {
    await createPost({ title: 'Visible' })

    const response = await api.get('/api/users')

    expect(response.status).toBe(200)
    expect(response.json[0].posts).toHaveLength(1)
    expect(response.json[0].posts[0].title).toBe('Visible')
  })

  it.each([
    ['title is missing', { title: undefined }],
    ['title is empty', { title: '' }],
    ['authorId is missing', { authorId: undefined }],
    ['authorId is not a string', { authorId: 0 }],
  ])('returns 400 when %s', async (_label, override) => {
    const response = await createPost(override)

    expect(response.status).toBe(400)
    expect(response.json).toMatchObject({
      error: expect.any(String),
    })
  })

  it('returns 404 when authorId does not match any user', async () => {
    const response = await createPost({
      authorId: randomUUID(),
    })

    expect(response.status).toBe(404)
    expect(response.json).toEqual({
      error: 'Author not found',
    })
  })
})

describe('PATCH /api/posts/:id', () => {
  it('publishes a post', async () => {
    const { json: post } = await createPost()

    const response = await api.patch(`/api/posts/${post.id}`, {
      published: true,
    })

    expect(response.status).toBe(200)
    expect(response.json).toMatchObject({
      id: post.id,
      title: 'Hello',
      published: true,
    })
  })

  it('unpublishes a post again', async () => {
    const { json: post } = await createPost()

    await api.patch(`/api/posts/${post.id}`, {
      published: true,
    })

    const response = await api.patch(`/api/posts/${post.id}`, {
      published: false,
    })

    expect(response.status).toBe(200)
    expect(response.json.published).toBe(false)
  })

  it('saves the change so it appears in GET /api/users', async () => {
    const { json: post } = await createPost()

    await api.patch(`/api/posts/${post.id}`, {
      published: true,
    })

    const response = await api.get('/api/users')

    expect(response.json[0].posts[0].published).toBe(true)
  })

  it('returns 404 when the post does not exist', async () => {
    const response = await api.patch('/api/posts/999', {
      published: true,
    })

    expect(response.status).toBe(404)
    expect(response.json).toEqual({
      error: 'Post not found',
    })
  })

  it('returns 400 when published is missing', async () => {
    const { json: post } = await createPost()

    const response = await api.patch(`/api/posts/${post.id}`, {})

    expect(response.status).toBe(400)
    expect(response.json).toEqual({
      error: 'published must be a boolean',
    })
  })
})

describe('DELETE /api/posts/:id', () => {
  it('deletes a post and returns 204', async () => {
    const { json: post } = await createPost()

    const response = await api.delete(`/api/posts/${post.id}`)

    expect(response.status).toBe(204)

    const users = (await api.get('/api/users')).json
    expect(users[0].posts).toEqual([])
  })

  it('leaves the author and their other posts alone', async () => {
    const { json: keep } = await createPost({
      title: 'Keep',
    })

    const { json: remove } = await createPost({
      title: 'Remove',
    })

    await api.delete(`/api/posts/${remove.id}`)

    const [user] = (await api.get('/api/users')).json

    expect(
        user.posts.map((post: { id: number }) => post.id),
    ).toEqual([keep.id])
  })

  it('returns 404 when the post does not exist', async () => {
    const response = await api.delete('/api/posts/999')

    expect(response.status).toBe(404)
    expect(response.json).toEqual({
      error: 'Post not found',
    })
  })
})
