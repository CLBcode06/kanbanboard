
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

// Replace the real database with the in-memory test database.
vi.mock('../db/index.ts', () => import('../test/testDb.ts'))

import { db, resetDb } from '../test/testDb.ts'
import { posts } from '../db/schema/index.ts'
import { startTestServer } from '../test/testApp.ts'

let api: Awaited<ReturnType<typeof startTestServer>>

beforeAll(async () => {
  api = await startTestServer()
})

afterAll(async () => {
  await api.close()
})

beforeEach(() => {
  resetDb()
  api.clearCookies()
})

const ada = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  password: 'Password123!',
}

const grace = {
  firstName: 'Grace',
  lastName: 'Hopper',
  email: 'grace@example.com',
  password: 'Password456!',
}

// Register a test user without logging in.
async function registerUser(user = ada) {
  const response = await api.post('/api/users', user)

  expect(response.status).toBe(201)

  return response.json.user
}

// Log in a registered user.
// The test server automatically retains the session cookie.
async function loginUser(user = ada) {
  const response = await api.post('/api/users/login', {
    email: user.email,
    password: user.password,
  })

  expect(response.status).toBe(200)

  return response.json.user
}

// Register and log in a user.
async function createAuthenticatedUser(user = ada) {
  const registeredUser = await registerUser(user)
  await loginUser(user)

  return registeredUser
}

// Create a post through the actual API.
async function createPost(title = 'Hello', body = 'First post') {
  const response = await api.post('/api/posts', {
    title,
    body,
  })

  expect(response.status).toBe(201)

  return response.json.post
}

// ========================================
// POST /api/posts
// ========================================

describe('POST /api/posts', () => {
  it('rejects post creation without authentication', async () => {
    const response = await api.post('/api/posts', {
      title: 'Hello',
      body: 'First post',
    })

    expect(response.status).toBe(401)
    expect(response.json).toEqual({
      error: 'Authentication required',
    })
  })

  it('creates a post belonging to the authenticated user', async () => {
    const user = await createAuthenticatedUser()

    const response = await api.post('/api/posts', {
      title: 'My first post',
      body: 'This is my first post',
    })

    expect(response.status).toBe(201)

    expect(response.json).toMatchObject({
      message: 'Post created successfully',
      post: {
        title: 'My first post',
        body: 'This is my first post',
        published: false,
        authorId: user.id,
      },
    })

    expect(response.json.post.id).toEqual(expect.any(Number))
  })

  it('does not allow the request body to spoof the post author', async () => {
    const user = await createAuthenticatedUser()

    const response = await api.post('/api/posts', {
      title: 'Spoofed author',
      body: 'Testing author ID protection',
      authorId: '00000000-0000-0000-0000-000000000000',
    })

    expect(response.status).toBe(201)

    expect(response.json.post.authorId).toBe(user.id)
    expect(response.json.post.authorId).not.toBe(
        '00000000-0000-0000-0000-000000000000',
    )
  })

  it('uses an empty body when no post body is provided', async () => {
    await createAuthenticatedUser()

    const response = await api.post('/api/posts', {
      title: 'Post without a body',
    })

    expect(response.status).toBe(201)
    expect(response.json.post.body).toBe('')
  })

  it('rejects a missing or empty title', async () => {
    await createAuthenticatedUser()

    const missingTitle = await api.post('/api/posts', {
      body: 'A post without a title',
    })

    const emptyTitle = await api.post('/api/posts', {
      title: '   ',
      body: 'A post with an empty title',
    })

    expect(missingTitle.status).toBe(400)
    expect(emptyTitle.status).toBe(400)
  })

  it('rejects a non-string post body', async () => {
    await createAuthenticatedUser()

    const response = await api.post('/api/posts', {
      title: 'Invalid body',
      body: 123,
    })

    expect(response.status).toBe(400)
    expect(response.json).toEqual({
      error: 'Post body must be a string',
    })
  })
})

// ========================================
// PATCH /api/posts/:id
// ========================================

describe('PATCH /api/posts/:id', () => {
  it('rejects post updates without authentication', async () => {
    const response = await api.patch('/api/posts/1', {
      title: 'Updated title',
    })

    expect(response.status).toBe(401)
    expect(response.json).toEqual({
      error: 'Authentication required',
    })
  })

  it('allows the owner to update their own post', async () => {
    await createAuthenticatedUser()

    const post = await createPost()

    const response = await api.patch(`/api/posts/${post.id}`, {
      title: 'Updated title',
      body: 'Updated body',
      published: true,
    })

    expect(response.status).toBe(200)

    expect(response.json).toMatchObject({
      message: 'Post updated successfully',
      post: {
        id: post.id,
        title: 'Updated title',
        body: 'Updated body',
        published: true,
        authorId: post.authorId,
      },
    })
  })

  it('prevents another user from updating a post', async () => {
    const owner = await registerUser(ada)
    await registerUser(grace)

    // Log in as the user who does not own the post.
    await loginUser(grace)

    const [post] = await db
        .insert(posts)
        .values({
          title: 'Owner post',
          body: 'Original body',
          authorId: owner.id,
        })
        .returning()

    const response = await api.patch(`/api/posts/${post.id}`, {
      title: 'Attempted takeover',
    })

    expect(response.status).toBe(404)
    expect(response.json).toEqual({
      error: 'Post not found',
    })

    // Confirm that the original post was not modified.
    const [storedPost] = await db
        .select()
        .from(posts)

    expect(storedPost.title).toBe('Owner post')
    expect(storedPost.body).toBe('Original body')
    expect(storedPost.authorId).toBe(owner.id)
  })

  it('does not allow the owner ID to be changed through an update', async () => {
    const user = await createAuthenticatedUser()

    const post = await createPost()

    const response = await api.patch(`/api/posts/${post.id}`, {
      title: 'Updated title',
      authorId: '00000000-0000-0000-0000-000000000000',
    })

    expect(response.status).toBe(200)
    expect(response.json.post.authorId).toBe(user.id)
  })

  it('rejects an empty update', async () => {
    await createAuthenticatedUser()

    const post = await createPost()

    const response = await api.patch(`/api/posts/${post.id}`, {})

    expect(response.status).toBe(400)
    expect(response.json).toEqual({
      error: 'At least one valid post field must be provided',
    })
  })

  it('rejects an invalid post ID', async () => {
    await createAuthenticatedUser()

    const response = await api.patch('/api/posts/invalid', {
      title: 'Updated title',
    })

    expect(response.status).toBe(400)
    expect(response.json).toEqual({
      error: 'Invalid post ID',
    })
  })

  it('rejects an invalid published value', async () => {
    await createAuthenticatedUser()

    const post = await createPost()

    const response = await api.patch(`/api/posts/${post.id}`, {
      published: 'true',
    })

    expect(response.status).toBe(400)
    expect(response.json).toEqual({
      error: 'Published must be a boolean',
    })
  })
})

// ========================================
// DELETE /api/posts/:id
// ========================================

describe('DELETE /api/posts/:id', () => {
  it('rejects post deletion without authentication', async () => {
    const response = await api.delete('/api/posts/1')

    expect(response.status).toBe(401)
    expect(response.json).toEqual({
      error: 'Authentication required',
    })
  })

  it('allows the owner to delete their own post', async () => {
    await createAuthenticatedUser()

    const post = await createPost()

    const response = await api.delete(`/api/posts/${post.id}`)

    expect(response.status).toBe(200)
    expect(response.json).toEqual({
      message: 'Post deleted successfully',
    })

    const remainingPosts = await db
        .select()
        .from(posts)

    expect(remainingPosts).toHaveLength(0)
  })

  it('prevents another user from deleting a post', async () => {
    const owner = await registerUser(ada)
    await registerUser(grace)

    // Log in as the user who does not own the post.
    await loginUser(grace)

    const [post] = await db
        .insert(posts)
        .values({
          title: 'Owner post',
          body: 'This post must not be deleted',
          authorId: owner.id,
        })
        .returning()

    const response = await api.delete(`/api/posts/${post.id}`)

    expect(response.status).toBe(404)
    expect(response.json).toEqual({
      error: 'Post not found',
    })

    // Confirm that the post still exists.
    const remainingPosts = await db
        .select()
        .from(posts)

    expect(remainingPosts).toHaveLength(1)
    expect(remainingPosts[0].id).toBe(post.id)
  })

  it('rejects an invalid post ID', async () => {
    await createAuthenticatedUser()

    const response = await api.delete('/api/posts/invalid')

    expect(response.status).toBe(400)
    expect(response.json).toEqual({
      error: 'Invalid post ID',
    })
  })
})

// ========================================
// TRUSTED ORIGIN VALIDATION
// ========================================

describe('Trusted Origin validation', () => {
  it.each([
    [
      'creation',
      () => api.post(
          '/api/posts',
          { title: 'Hello', body: 'First post' },
          'https://evil.example',
      ),
    ],
    [
      'updates',
      () => api.patch(
          '/api/posts/1',
          { published: true },
          'https://evil.example',
      ),
    ],
    [
      'deletion',
      () => api.delete('/api/posts/1', 'https://evil.example'),
    ],
  ])(
      'rejects post %s requests from an untrusted origin',
      async (_label, makeRequest) => {
        const response = await makeRequest()

        expect(response.status).toBe(403)
        expect(response.json).toEqual({
          error: 'Request origin is not permitted',
        })
      },
  )

  it.each([
    [
      'creation',
      () => api.post('/api/posts', {}, null),
    ],
    [
      'updates',
      () => api.patch('/api/posts/1', {}, null),
    ],
    [
      'deletion',
      () => api.delete('/api/posts/1', null),
    ],
  ])(
      'rejects post %s requests without an Origin header',
      async (_label, makeRequest) => {
        const response = await makeRequest()

        expect(response.status).toBe(403)
        expect(response.json).toEqual({
          error: 'Request origin could not be verified',
        })
      },
  )
})
