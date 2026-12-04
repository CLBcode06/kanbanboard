import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { anchorLinks, columns, issues, projects, types } from '../db/schema/index.ts'
import { createDefaultAnchorLinks } from '../services/anchorLinks.ts'
import { requireSession } from '../middleware/requireSession.ts'

const DEFAULT_COLUMNS = [
  { name: 'To Do', position: 0 },
  { name: 'In Progress', position: 1 },
  { name: 'In Review', position: 2 },
  { name: 'Done', position: 3 },
]

const DEFAULT_TYPES = [
  { id: 'feature', title: 'Feature', colourHex: 0x3b82f6 },
  { id: 'bug', title: 'Bug', colourHex: 0xef4444 },
]

export const projectsRouter = Router()

// Every project route requires a valid session. requireSession verifies the
// Bearer token and attaches the authenticated user's ID to req.userId.
projectsRouter.use(requireSession)

// List the authenticated user's projects only.
projectsRouter.get('/', async (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const userProjects = await db.query.projects.findMany({
    where: eq(projects.ownerId, userId),
    orderBy: [asc(projects.createdAt)],
  })

  res.json(userProjects)
})

// Get a single project and its sorted columns for the Kanban board.
// Non-owners get the same 404 as a missing project, so a project's
// existence is never leaked.
projectsRouter.get('/:projectId', async (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = req.params

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
    with: {
      anchorLinks: {
        orderBy: [asc(anchorLinks.position)],
      },
      columns: {
        orderBy: [asc(columns.position)],
        with: {
          issues: {
            orderBy: [asc(issues.position)],
          },
        },
      },
    },
  })

  if (!project || project.ownerId !== userId) {
    return res.status(404).json({ error: 'Project not found' })
  }

  res.json(project)
})

// Create a project for the authenticated user. The owner is always derived
// from the verified session; any client-provided ownerId is ignored.
projectsRouter.post('/', (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { name } = req.body as { name?: unknown }
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Project name is required' })
  }

  const created = db.transaction((tx) => {
    const [newProject] = tx
      .insert(projects)
      .values({ name: name.trim(), ownerId: userId })
      .returning()
      .all()

    tx.insert(columns)
      .values(
        DEFAULT_COLUMNS.map((col) => ({
          name: col.name,
          position: col.position,
          projectId: newProject.id,
        })),
      )
      .run()

    tx.insert(types)
      .values(
        DEFAULT_TYPES.map((type) => ({
          id: type.id,
          title: type.title,
          colourHex: type.colourHex,
          projectId: newProject.id,
        })),
      )
      .run()

    createDefaultAnchorLinks(tx, newProject.id).all()

    return newProject
  })

  res.status(201).json(created)
})

// Rename a project. Non-owners get a 404, matching the detail route.
projectsRouter.patch('/:projectId', async (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const { projectId } = req.params
  const { name } = req.body as { name?: unknown }

  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Project name is required' })
  }

  const existing = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
  })

  if (!existing || existing.ownerId !== userId) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const [updated] = await db
    .update(projects)
    .set({ name: name.trim() })
    .where(eq(projects.id, projectId))
    .returning()

  res.json(updated)
})

// Delete a project. Only the owner may delete; missing projects are 404 and
// other users' projects are 403 (this is a destructive action, so the caller
// gets explicit feedback rather than a disguised 404).
projectsRouter.delete('/:projectId', async (req, res) => {
  const userId = req.userId
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const existing = await db.query.projects.findFirst({
    where: eq(projects.id, req.params.projectId),
  })

  if (!existing) {
    return res.status(404).json({ error: 'Project not found' })
  }

  if (existing.ownerId !== userId) {
    return res.status(403).json({ error: 'You do not own this project' })
  }

  await db.delete(projects).where(eq(projects.id, req.params.projectId))
  res.status(204).send()
})
