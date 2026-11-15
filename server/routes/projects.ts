import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { columns } from '../db/schema/index.ts';
import { projects } from '../db/schema/index.ts';

const DEFAULT_COLUMNS = [
  { name: 'To Do', position: 0 },
  { name: 'In Progress', position: 1 },
  { name: 'In Review', position: 2 },
  { name: 'Done', position: 3 },
];

export const projectsRouter = Router()

projectsRouter.get('/:projectId', async (req, res) => {
  const { projectId } = req.params;
  const project = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
    with: { columns: true },
  });

  res.json(project);
});


// await db.insert(columns).values(
//   DEFAULT_COLUMNS.map((col) => ({
//     name: col.name,
//     position: col.position,
//     projectId: newProject.id,
//   }))
// );