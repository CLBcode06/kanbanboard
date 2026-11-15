import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { db } from '../db/index.ts';
import { columns, projects } from '../db/schema/index.ts';

const DEFAULT_COLUMNS = [
  { name: 'To Do', position: 0 },
  { name: 'In Progress', position: 1 },
  { name: 'In Review', position: 2 },
  { name: 'Done', position: 3 },
];

export const projectsRouter = Router();

// GET /api/projects - List all projects (e.g., for a sidebar or dashboard)
projectsRouter.get('/', async (_req, res) => {
  const allProjects = await db.query.projects.findMany();
  res.json(allProjects);
});

// GET /api/projects/:projectId - Get a single project + its sorted columns (for the Kanban board)
projectsRouter.get('/:projectId', async (req, res) => {
  const { projectId } = req.params;

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
    with: {
      columns: {
        orderBy: [asc(columns.position)],
      },
    },
  });

  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  res.json(project);
});

projectsRouter.post('/', async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Project name is required' });
  }

  const projectId = randomUUID();

  const created = db.transaction((tx) => {
    const [newProject] = tx
      .insert(projects)
      .values({ id: projectId, name: name.trim(), ownerId: 'default-owner-id' }) // Replace with actual owner ID logic
      .returning()
      .all();

    tx.insert(columns)
      .values(
        DEFAULT_COLUMNS.map((col) => ({
          id: randomUUID(),
          name: col.name,
          position: col.position,
          projectId: newProject.id,
        }))
      )
      .run();

    return newProject;
  });

  res.status(201).json(created);
});

projectsRouter.delete('/:projectId', async (req, res) => {
  const { projectId } = req.params;
  await db.delete(projects).where(eq(projects.id, projectId));
  res.status(204).send();
});