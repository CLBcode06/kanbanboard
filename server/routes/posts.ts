import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { posts, type NewPost } from '../db/schema/index.ts'

// Mounted at /api/posts in server/index.ts
export const postsRouter = Router()

postsRouter.post('/', async (req, res) => {
  const { title, body, authorId } = req.body as NewPost
  if (!title || !authorId) return res.status(400).json({ error: 'title and authorId are required' })
  const [post] = await db.insert(posts).values({ title, body, authorId }).returning()
  res.status(201).json(post)
})

postsRouter.patch('/:id', async (req, res) => {
  const { published } = req.body as { published: boolean }
  const [post] = await db
    .update(posts)
    .set({ published })
    .where(eq(posts.id, Number(req.params.id)))
    .returning()
  if (!post) return res.status(404).json({ error: 'Post not found' })
  res.json(post)
})

postsRouter.delete('/:id', async (req, res) => {
  await db.delete(posts).where(eq(posts.id, Number(req.params.id)))
  res.status(204).end()
})
