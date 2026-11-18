import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { issues } from '../db/schema/index.ts'

export const issuesRouter = Router()

issuesRouter.get('/', async (_req, res) => {
    const result = await db.query.issues.findMany({ orderBy: [asc(issues.createdAt)] })
})