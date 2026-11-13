import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { users, type NewUser } from '../db/schema/index.ts'

// Mounted at /api/users in server/index.ts, so paths here are relative to that
export const usersRouter = Router()

usersRouter.get('/', async (_req, res) => {
  const result = await db.query.users.findMany({ with: { posts: true } })
  res.json(result)
})

usersRouter.post('/', async (req, res) => {
  const { name, email } = req.body as NewUser
  if (!name || !email) return res.status(400).json({ error: 'name and email are required' })
  try {
    const [user] = await db.insert(users).values({ name, email }).returning()
    res.status(201).json(user)
  } catch {
    res.status(409).json({ error: 'That email is already in use' })
  }
})

usersRouter.delete('/:id', async (req, res) => {
  await db.delete(users).where(eq(users.id, Number(req.params.id)))
  res.status(204).end()
})
