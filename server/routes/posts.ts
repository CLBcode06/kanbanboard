
import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { posts, users, type NewPost } from '../db/schema/index.ts'

// Mounted at /api/posts in server/index.ts
export const postsRouter = Router()

// Create a post
postsRouter.post('/', async (req, res) => {
  const { title, body, authorId } = req.body as NewPost

  if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof authorId !== 'string' ||
      !authorId.trim()
  ) {
    return res.status(400).json({
      error: 'title and authorId are required',
    })
  }

  // Check that the author exists
  const [author] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, authorId))
      .limit(1)

  if (!author) {
    return res.status(404).json({
      error: 'Author not found',
    })
  }

  const [post] = await db
      .insert(posts)
      .values({
        title: title.trim(),
        body: typeof body === 'string' ? body : '',
        authorId,
      })
      .returning()

  return res.status(201).json(post)
})

// Update published status
postsRouter.patch('/:id', async (req, res) => {
  const postId = Number(req.params.id)
  const { published } = req.body as { published?: boolean }

  if (!Number.isSafeInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: 'Invalid post ID' })
  }

  if (typeof published !== 'boolean') {
    return res.status(400).json({
      error: 'published must be a boolean',
    })
  }

  const [post] = await db
      .update(posts)
      .set({ published })
      .where(eq(posts.id, postId))
      .returning()

  if (!post) {
    return res.status(404).json({ error: 'Post not found' })
  }

  return res.json(post)
})

// Delete a post
postsRouter.delete('/:id', async (req, res) => {
  const postId = Number(req.params.id)

  if (!Number.isSafeInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: 'Invalid post ID' })
  }

  const [post] = await db
      .delete(posts)
      .where(eq(posts.id, postId))
      .returning({ id: posts.id })

  if (!post) {
    return res.status(404).json({ error: 'Post not found' })
  }

  return res.status(204).end()
})
