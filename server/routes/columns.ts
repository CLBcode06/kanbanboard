import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { columns } from '../db/schema/index.ts'
import { requireSession } from '../middleware/requireSession.ts'
import { getProjectRole } from '../services/projectMembers.ts'
import { can, PROJECT_PERMISSIONS } from '../services/projectPermissions.ts'

export const columnsRouter = Router()

// Board data is only available to authenticated project members.
columnsRouter.use(requireSession)

// Get all columns for a project in order. Any project member can view.
columnsRouter.get('/:projectId', async (req, res) => {
  const { projectId } = req.params

  const role = getProjectRole(projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const result = await db.query.columns.findMany({
    where: eq(columns.projectId, projectId),
    orderBy: [asc(columns.position)],
  })

  res.json(result)
})

// The permission matrix does not define column management, so it is treated as
// board-structure management: closest to editing project details. Only Admin
// and Project Manager may create, rename or delete columns.
const BOARD_STRUCTURE_PERMISSIONS = [PROJECT_PERMISSIONS.EDIT_PROJECT] as const

function canManageBoardStructure(role: ReturnType<typeof getProjectRole>): boolean {
  if (!role) return false
  return can(role, BOARD_STRUCTURE_PERMISSIONS[0])
}

// Add a new column to a project
columnsRouter.post('/', async (req, res) => {
  const { name, projectId, position } = req.body

  if (!name?.trim() || typeof name !== 'string' || !projectId) {
    return res.status(400).json({ error: 'Name and projectId are required' })
  }

  const role = getProjectRole(String(projectId), req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }
  if (!canManageBoardStructure(role)) {
    return res.status(403).json({ error: 'You are not allowed to manage this board' })
  }

  // If position isn't passed, place it at the end
  let nextPosition = position
  if (nextPosition === undefined) {
    const existing = await db.query.columns.findMany({
      where: eq(columns.projectId, String(projectId)),
    })
    nextPosition = existing.length
  }

  const [newColumn] = await db
    .insert(columns)
    .values({
      name: name.trim(),
      projectId: String(projectId),
      position: nextPosition,
    })
    .returning()

  res.status(201).json(newColumn)
})

columnsRouter.patch('/:columnId', async (req, res) => {
  const { columnId } = req.params
  const { name, position } = req.body

  const column = await db.query.columns.findFirst({ where: eq(columns.id, columnId) })
  if (!column) {
    return res.status(404).json({ error: 'Column not found' })
  }

  const role = getProjectRole(column.projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Column not found' })
  }
  if (!canManageBoardStructure(role)) {
    return res.status(403).json({ error: 'You are not allowed to manage this board' })
  }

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

  const column = await db.query.columns.findFirst({ where: eq(columns.id, columnId) })
  if (!column) {
    return res.status(404).json({ error: 'Column not found' })
  }

  const role = getProjectRole(column.projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Column not found' })
  }
  if (!canManageBoardStructure(role)) {
    return res.status(403).json({ error: 'You are not allowed to manage this board' })
  }

  await db.delete(columns).where(eq(columns.id, columnId))
  res.status(204).send()
})
