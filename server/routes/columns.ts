import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { columns } from '../db/schema/index.ts'

export const columnsRouter = Router()

columnsRouter.get('/:projectId', async (req, res) => {
  const projectId = String(req.query.projectId);

  if (Number.isNaN(projectId)) {
    return res.status(400).json({ error: 'Invalid projectId' });
  }

  const result = await db.query.columns.findMany({
    where: eq(columns.projectId, projectId),
    with: { projects: true },
  });

  res.json(result);
});