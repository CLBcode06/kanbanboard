
import { Router } from 'express'
import { and, eq } from 'drizzle-orm'

import { db } from '../db/index.ts'
import { posts } from '../db/schema/index.ts'

import { requireAuth } from '../middleware/requireAuth.ts'
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.ts'

export const postsRouter = Router()

// ========================================
// POST /api/posts
// ========================================
// Create a post owned by the authenticated user.

postsRouter.post(
    '/',
    requireTrustedOrigin,
    requireAuth,
    async (req, res) => {
      const { title, body } = req.body ?? {}

      if (
          typeof req.body !== 'object' ||
          req.body === null ||
          Array.isArray(req.body)
      ) {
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
    },
)

// ========================================
// PATCH /api/posts/:id
// ========================================
// Only the owner of a post can update it.

postsRouter.patch(
    '/:id',
    requireTrustedOrigin,
    requireAuth,
    async (req, res) => {
      const postId = Number(req.params.id)

      if (!Number.isSafeInteger(postId) || postId <= 0) {
        return res.status(400).json({
          error: 'Invalid post ID',
        })
      }

      if (
          typeof req.body !== 'object' ||
          req.body === null ||
          Array.isArray(req.body)
      ) {
        return res.status(400).json({
          error: 'A valid request body is required',
        })
      }

      const updates: {
        title?: string
        body?: string
        published?: boolean
      } = {}

      if (Object.hasOwn(req.body, 'title')) {
        if (
            typeof req.body.title !== 'string' ||
            !req.body.title.trim()
        ) {
          return res.status(400).json({
            error: 'Post title must be a non-empty string',
          })
        }

        updates.title = req.body.title.trim()
      }

      if (Object.hasOwn(req.body, 'body')) {
        if (typeof req.body.body !== 'string') {
          return res.status(400).json({
            error: 'Post body must be a string',
          })
        }

        updates.body = req.body.body
      }

      if (Object.hasOwn(req.body, 'published')) {
        if (typeof req.body.published !== 'boolean') {
          return res.status(400).json({
            error: 'Published must be a boolean',
          })
        }

        updates.published = req.body.published
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: 'At least one valid post field must be provided',
        })
      }

      // Match both the post ID and the authenticated owner.
      // This prevents users from modifying another user's post.
      const [post] = await db
          .update(posts)
          .set(updates)
          .where(
              and(
                  eq(posts.id, postId),
                  eq(posts.authorId, req.userId!),
              ),
          )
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
    },
)

// ========================================
// DELETE /api/posts/:id
// ========================================
// Only the owner of a post can delete it.

postsRouter.delete(
    '/:id',
    requireTrustedOrigin,
    requireAuth,
    async (req, res) => {
      const postId = Number(req.params.id)

      if (!Number.isSafeInteger(postId) || postId <= 0) {
        return res.status(400).json({
          error: 'Invalid post ID',
        })
      }

      // Match both the post ID and the authenticated owner.
      const [deletedPost] = await db
          .delete(posts)
          .where(
              and(
                  eq(posts.id, postId),
                  eq(posts.authorId, req.userId!),
              ),
          )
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
    },
)
