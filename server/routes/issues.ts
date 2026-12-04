import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { issues } from '../db/schema/index.ts'
import { requireSession } from '../middleware/requireSession.ts'

export const issuesRouter = Router()

// Board data is only available to authenticated users.
issuesRouter.use(requireSession)

//getting all issues for a column in order
issuesRouter.get('/:columnId', async (_req, res) => {
  const { columnId } = _req.params

  const result = await db.query.issues.findMany({
    where: eq(issues.columnId, columnId),
    orderBy: [asc(issues.position)],
    // Include the assignee's public profile so the board can search by
    // assignee name without a separate users request. Null for unassigned.
    with: {
      assignee: {
        columns: { password: false },
      },
    },
  })

  res.json(result)
})

issuesRouter.post('/', async (req, res) => {
  const {
    name,
    description,
    context,
    columnId,
    typeId,
    position,
    dueDate,
    assigneeId,
    importanceWeight,
  } = req.body

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof description !== 'string' ||
    typeof context !== 'string' ||
    typeof columnId !== 'string' ||
    !columnId ||
    typeof typeId !== 'string' ||
    !typeId
  ) {
    return res.status(400).json({
      error: 'name, description, context, columnId, and typeId are required',
    })
  }

  let nextPosition = position
  if (nextPosition === undefined) {
    const existing = await db.query.issues.findMany({
      where: eq(issues.columnId, columnId),
    })
    nextPosition = existing.length
  }

  const [result] = await db
    .insert(issues)
    .values({
      name: name.trim(),
      description: description.trim(),
      context: context.trim(),
      columnId,
      typeId,
      position: nextPosition,
      createdAt: new Date().toISOString(),
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      ...(assigneeId !== undefined && { assigneeId }),
      ...(importanceWeight !== undefined && { importanceWeight }),
    })
    .returning()

  res.status(201).json(result)
})

issuesRouter.patch('/:issueId', async (req, res) => {
  const { issueId } = req.params
  const {
    name,
    description,
    context,
    columnId,
    typeId,
    position,
    dueDate,
    assigneeId,
    importanceWeight,
  } = req.body

  const [updated] = await db
    .update(issues)
    .set({
      ...(name !== undefined && { name: name.trim() }),
      ...(description !== undefined && { description: description.trim() }),
      ...(context !== undefined && { context: context.trim() }),
      ...(columnId !== undefined && { columnId }),
      ...(typeId !== undefined && { typeId }),
      ...(position !== undefined && { position }),
      ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate).toISOString() : null }),
      ...(assigneeId !== undefined && { assigneeId }),
      ...(importanceWeight !== undefined && { importanceWeight }),
    })
    .where(eq(issues.id, issueId))
    .returning()

  if (!updated) {
    return res.status(404).json({ error: 'Issue not found' })
  }

  res.json(updated)
})

issuesRouter.delete('/:issueId', async (req, res) => {
  const { issueId } = req.params
  await db.delete(issues).where(eq(issues.id, issueId))
  res.status(204).send()
})
