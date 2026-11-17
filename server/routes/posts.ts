import { Router } from 'express'
import { and, eq } from 'drizzle-orm'

import { db } from '../db/index.ts'
import { posts } from '../db/schema/index.ts'

import { requireAuth } from '../middleware/requireAuth.ts'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.ts'

type PostUpdates = {
  title?: string
  body?: string
  published?: boolean
}

type PostUpdateResult = { success: true; updates: PostUpdates } | { success: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function buildPostUpdates(body: Record<string, unknown>): PostUpdateResult {
  const updates: PostUpdates = {}

  if (Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return { success: false, error: 'Post title must be a non-empty string' }
    }

    updates.title = body.title.trim()
  }

  if (Object.hasOwn(body, 'body')) {
    if (typeof body.body !== 'string') {
      return { success: false, error: 'Post body must be a string' }
    }

    updates.body = body.body
  }

  if (Object.hasOwn(body, 'published')) {
    if (typeof body.published !== 'boolean') {
      return { success: false, error: 'Published must be a boolean' }
    }

    updates.published = body.published
  }

  if (Object.keys(updates).length === 0) {
    return {
      success: false,
      error: 'At least one valid post field must be provided',
    }
  }

  return { success: true, updates }
}

export const postsRouter = Router()

// ========================================
// POST /api/posts
// ========================================
// Create a post owned by the authenticated user.

postsRouter.post('/', requireTrustedOrigin, requireAuth, async (req, res) => {
  const { title, body } = req.body ?? {}

  if (!isRecord(req.body)) {
    return res.status(400).json({
      error: 'A valid request body is required',
    })
  }

  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({
      error: 'A post title is required',
    })
  }

  if (body !== undefined && typeof body !== 'string') {
    return res.status(400).json({
      error: 'Post body must be a string',
    })
  }

  const [post] = await db
    .insert(posts)
    .values({
      title: title.trim(),
      body: body ?? '',
      authorId: req.userId!,
    })
    .returning()

  return res.status(201).json({
    message: 'Post created successfully',
    post,
  })
})

// ========================================
// PATCH /api/posts/:id
// ========================================
// Only the owner of a post can update it.

postsRouter.patch('/:id', requireTrustedOrigin, requireAuth, async (req, res) => {
  const postId = Number(req.params.id)

  if (!Number.isSafeInteger(postId) || postId <= 0) {
    return res.status(400).json({
      error: 'Invalid post ID',
    })
  }

  if (!isRecord(req.body)) {
    return res.status(400).json({
      error: 'A valid request body is required',
    })
  }

  const result = buildPostUpdates(req.body)

  if (!result.success) {
    return res.status(400).json({
      error: result.error,
    })
  }

  // Match both the post ID and the authenticated owner.
  // This prevents users from modifying another user's post.
  const [post] = await db
    .update(posts)
    .set(result.updates)
    .where(and(eq(posts.id, postId), eq(posts.authorId, req.userId!)))
    .returning()

  if (!post) {
    return res.status(404).json({
      error: 'Post not found',
    })
  }

  return res.status(200).json({
    message: 'Post updated successfully',
    post,
  })
})

// ========================================
// DELETE /api/posts/:id
// ========================================
// Only the owner of a post can delete it.

postsRouter.delete('/:id', requireTrustedOrigin, requireAuth, async (req, res) => {
  const postId = Number(req.params.id)

  if (!Number.isSafeInteger(postId) || postId <= 0) {
    return res.status(400).json({
      error: 'Invalid post ID',
    })
  }

  // Match both the post ID and the authenticated owner.
  const [deletedPost] = await db
    .delete(posts)
    .where(and(eq(posts.id, postId), eq(posts.authorId, req.userId!)))
    .returning({
      id: posts.id,
    })

  if (!deletedPost) {
    return res.status(404).json({
      error: 'Post not found',
    })
  }

  return res.status(200).json({
    message: 'Post deleted successfully',
  })
})
