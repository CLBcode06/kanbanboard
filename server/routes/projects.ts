import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { columns, issues, projects } from '../db/schema/index.ts'

const DEFAULT_COLUMNS = [
  { name: 'To Do', position: 0 },
  { name: 'In Progress', position: 1 },
  { name: 'In Review', position: 2 },
  { name: 'Done', position: 3 },
]

export const projectsRouter = Router()

// List projects. Pass ?ownerId= to limit the list to one user's projects.
projectsRouter.get('/', async (req, res) => {
  const { ownerId } = req.query

  const allProjects = await db.query.projects.findMany({
    ...(typeof ownerId === 'string' && ownerId ? { where: eq(projects.ownerId, ownerId) } : {}),
  })
  res.json(allProjects)
})

// Get a single project and its sorted columns for the Kanban board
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

  if (!project) {
    return res.status(404).json({ error: 'Project not found' })
  }

  res.json(project)
})

// create project
projectsRouter.post('/', (req, res) => {
  const { name, ownerId } = req.body
  if (typeof name !== 'string' || !name?.trim() || !ownerId) {
    return res.status(400).json({ error: 'Project name and owner ID are required' })
  }

  const created = db.transaction((tx) => {
    const [newProject] = tx
      .insert(projects)
      .values({ name: name.trim(), ownerId: ownerId })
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
  await db.delete(projects).where(eq(projects.id, projectId))
  res.status(204).send()
})
