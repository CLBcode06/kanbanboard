
import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { users, type NewUser } from '../db/schema/index.ts'
import { hashPassword } from '../utils/password.ts'

// Mounted at /api/users in server/index.ts, so paths here are relative to that
export const usersRouter = Router()

const publicUser = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  email: users.email,
  createdAt: users.createdAt,
}

usersRouter.get('/', async (_req, res) => {
  const result = await db.query.users.findMany({
    columns: { password: false },
  })
  res.json(result)
})

usersRouter.patch('/:id', async (req, res) => {
  const data = req.body as Record<string, any>
  const [user] = await db.update(users)
      .set(data)
      .where(eq(users.id, req.params.id))
      .returning(publicUser)
  res.json(user)
})

usersRouter.get('/:id', async (req, res) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, req.params.id),
    columns: { password: false },
  })
  if (!user) return res.status(404).json({ error: 'User not found' })
  res.json(user)
})

usersRouter.post('/', async (req, res) => {
  const { firstName, lastName, email, password } = req.body as NewUser

  if (!firstName || !lastName || !email || !password) {
    return res.status(400).json({ error: 'firstName, lastName, email, and password are required' })
  }

  const normalisedEmail = email.trim().toLocaleLowerCase()

  try {
    const existing = await db.query.users.findFirst({ where: eq(users.email, normalisedEmail) })
    if (existing) return res.status(409).json({ error: 'That email is already in use' })

    // Hash the password before storing it in the database
    const hashedPassword = await hashPassword(password)

    const [user] = await db
        .insert(users)
        .values({
          firstName,
          lastName,
          email: email.trim().toLocaleLowerCase(),
          password: hashedPassword,
        })
        .returning(publicUser)

    return res.status(201).json(user)
  } catch (e) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'That email is already in use' })
    }

    console.error(e)
    return res.status(500).json({ error: 'Something went wrong' })
  }
})

usersRouter.delete('/:id', async (req, res) => {
  await db.delete(users).where(eq(users.id, req.params.id))
  res.status(204).end()
})
