import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { types } from '../db/schema/types.ts'
import { requireSession } from '../middleware/requireSession.ts'
import { getProjectRole } from '../services/projectMembers.ts'

export const typesRouter = Router()

// Issue types are board data: available to every authenticated project member.
typesRouter.use(requireSession)

// All issue types belonging to a project. Every project role may view them
// (the board needs them to render cards and the Create Issue modal); anyone
// else gets the same 404 as a missing project, so nothing leaks.
typesRouter.get('/:projectId', (req, res) => {
  const { projectId } = req.params

  const role = getProjectRole(projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const result = db.select().from(types).where(eq(types.projectId, projectId)).all()
  res.json(result)
})
