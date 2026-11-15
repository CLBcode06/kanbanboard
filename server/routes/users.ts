import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { randomBytes, scrypt as scryptCallback,} from 'node:crypto'
import { promisify } from 'node:util'

import { db } from '../db/index.ts'
import { users } from '../db/schema/index.ts'

const scrypt = promisify(scryptCallback)

export const usersRouter = Router()

//Hash passwords using Node.js scrypt.
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')

  const derivedKey = (await scrypt(
      password,
      salt,
      64
  )) as Buffer

  return `scrypt:${salt}:${derivedKey.toString('hex')}`
}

//GET /api/users

//Return users and their posts without exposing passwords.
usersRouter.get('/', async (_req, res) => {
  const result = await db.query.users.findMany({
    columns: {
      password: false,
    },
    with: {
      posts: true,
    },
  })

  return res.json(result)
})

//POST /api/users

//Register a new user.
usersRouter.post('/', async (req, res) => {
  const body: unknown = req.body

  if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
  ) {
    return res.status(400).json({
      error: 'Invalid request body',
    })
  }

  const {
    firstName,
    lastName,
    email,
    password,
  } = body as Record<string, unknown>

  //Check required field types.
  if (
      typeof firstName !== 'string' ||
      typeof lastName !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
  ) {
    return res.status(400).json({
      error: 'First name, last name, email and password are required',
    })
  }

  //Normalise input.
  const cleanFirstName = firstName.trim()
  const cleanLastName = lastName.trim()
  const cleanEmail = email.trim().toLowerCase()

  //Check empty fields.
  if (
      !cleanFirstName ||
      !cleanLastName ||
      !cleanEmail ||
      !password
  ) {
    return res.status(400).json({
      error: 'All registration fields are required',
    })
  }

  //Check maximum field lengths.
  if (
      cleanFirstName.length > 100 ||
      cleanLastName.length > 100 ||
      cleanEmail.length > 254 ||
      password.length > 1024
  ) {
    return res.status(400).json({
      error: 'One or more fields exceed the permitted length',
    })
  }

  //Validate email.
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!emailPattern.test(cleanEmail)) {
    return res.status(400).json({
      error: 'Please enter a valid email address',
    })
  }

  //Validate password.
  if (password.length < 8) {
    return res.status(400).json({
      error: 'Password must be at least 8 characters long',
    })
  }

  try {
    //Check whether the email already exists.
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, cleanEmail),
    })

    if (existingUser) {
      return res.status(409).json({
        error: 'That email is already in use',
      })
    }

    //Hash password before storing it.
    const hashedPassword = await hashPassword(password)

    //Create the user.
    const [user] = await db
        .insert(users)
        .values({
          firstName: cleanFirstName,
          lastName: cleanLastName,
          email: cleanEmail,
          password: hashedPassword,
        })
        .returning({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          createdAt: users.createdAt,
        })

    return res.status(201).json({
      message: 'Account created successfully',
      user,
    })

  } catch (error) {
    //Handle duplicate email constraint errors.
    if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'SQLITE_CONSTRAINT_UNIQUE'
    ) {
      return res.status(409).json({
        error: 'That email is already in use',
      })
    }

    //Forward unexpected errors to Express.
    throw error
  }
})

//DELETE /api/users/:id
//Delete a user using their UUID.
usersRouter.delete('/:id', async (req, res) => {
  const id = req.params.id

  if (!id) {
    return res.status(400).json({
      error: 'Invalid user ID',
    })
  }

  await db
      .delete(users)
      .where(eq(users.id, id))

  return res.status(204).end()
})

//WILL NEED TESTING DONE