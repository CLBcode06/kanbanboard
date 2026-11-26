import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { columns, issues, projects } from '../db/schema/index.ts'
import { requireAuth } from '../middleware/requireAuth.ts'

const DEFAULT_COLUMNS = [
  { name: 'To Do', position: 0 },
  { name: 'In Progress', position: 1 },
  { name: 'In Review', position: 2 },
  { name: 'Done', position: 3 },
]

export const projectsRouter = Router()

// Every project route requires an authenticated session. Ownership is always
// derived from the verified session (req.userId), never from client input.
projectsRouter.use(requireAuth)

// List the authenticated user's projects.
projectsRouter.get('/', async (req, res) => {
  const allProjects = await db.query.projects.findMany({
    where: eq(projects.ownerId, req.userId as string),
  })
  res.json(allProjects)
})

// Get a single project and its sorted columns for the Kanban board.
// Only the project's owner may read it.
projectsRouter.get('/:projectId', async (req, res) => {
  const { projectId } = req.params

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
    with: {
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

  // 404 (not 403) for both missing and foreign projects, so the response
  // does not reveal whether someone else's project exists.
  if (!project || project.ownerId !== req.userId) {
    return res.status(404).json({ error: 'Project not found' })
  }

  res.json(project)
})

// Create a project under the authenticated user's identity. The owner comes
// from the verified session; any ownerId in the request body is ignored.
projectsRouter.post('/', (req, res) => {
  const { name } = req.body
  if (typeof name !== 'string' || !name?.trim()) {
    return res.status(400).json({ error: 'Project name is required' })
  }

  const created = db.transaction((tx) => {
    const [newProject] = tx
      .insert(projects)
      .values({ name: name.trim(), ownerId: req.userId as string })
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

    return newProject
  })

  res.status(201).json(created)
})

projectsRouter.delete('/:projectId', async (req, res) => {
  const { projectId } = req.params

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
  })

  if (!project || project.ownerId !== req.userId) {
    return res.status(404).json({ error: 'Project not found' })
  }

  await db.delete(projects).where(eq(projects.id, projectId))
  res.status(204).send()
})
