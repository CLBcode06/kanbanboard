import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { columns } from '../db/schema/index.ts'
import { requireSession } from '../middleware/requireSession.ts'

export const columnsRouter = Router()

// Board data is only available to authenticated users.
columnsRouter.use(requireSession)

// Get all columns for a project in order
columnsRouter.get('/:projectId', async (req, res) => {
  const { projectId } = req.params

  const result = await db.query.columns.findMany({
    where: eq(columns.projectId, projectId),
    orderBy: [asc(columns.position)],
  })

  res.json(result)
})

// Add a new column to a project
columnsRouter.post('/', async (req, res) => {
  const { name, projectId, position } = req.body

  if (!name?.trim() || typeof name !== 'string' || !projectId) {
    return res.status(400).json({ error: 'Name and projectId are required' })
  }

  // If position isn't passed, place it at the end
  let nextPosition = position
  if (nextPosition === undefined) {
    const existing = await db.query.columns.findMany({
      where: eq(columns.projectId, projectId),
    })
    nextPosition = existing.length
  }

  const [newColumn] = await db
    .insert(columns)
    .values({
      name: name.trim(),
      projectId,
      position: nextPosition,
    })
    .returning()

  res.status(201).json(newColumn)
})

columnsRouter.patch('/:columnId', async (req, res) => {
  const { columnId } = req.params
  const { name, position } = req.body

  const [updated] = await db
    .update(columns)
    .set({
      ...(name !== undefined && { name: name.trim() }),
      ...(position !== undefined && { position }),
    })
    .where(eq(columns.id, columnId))
    .returning()

  if (!updated) {
    return res.status(404).json({ error: 'Column not found' })
  }

  res.json(updated)
})

columnsRouter.delete('/:columnId', async (req, res) => {
  const { columnId } = req.params
  await db.delete(columns).where(eq(columns.id, columnId))
  res.status(204).send()
})
