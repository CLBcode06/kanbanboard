
import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { users } from '../db/schema/index.ts'
import { createSession } from '../utils/session.ts'

export const authRouter = Router()

authRouter.post('/login', async (req, res) => {
    const { email, password } = req.body as {
        email?: string
        password?: string
    }

    // Check that both fields have been provided
    if (
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        !email.trim() ||
        !password
    ) {
        return res.status(400).json({
            error: 'Email and password are required',
        })
    }

    const normalisedEmail = email.trim().toLowerCase()

    try {
        // Find the user using their email address
        const user = await db.query.users.findFirst({
            where: eq(users.email, normalisedEmail),
        })

        // Check whether the user exists and the password matches
        if (!user || user.password !== password) {
            return res.status(401).json({
                error: 'Invalid email or password',
            })
        }

        // Create a session token for the logged-in user
        const token = createSession(user.id)

        // Return the user and session token
        return res.status(200).json({
            token,
            user: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                createdAt: user.createdAt,
            },
        })
    } catch (e) {
        console.error(e)

        return res.status(500).json({
            error: 'Something went wrong',
        })
    }
})
