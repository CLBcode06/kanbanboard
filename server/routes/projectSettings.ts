import { Router } from 'express'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db'
import { projectSettings, DEFAULT_PROJECT_SETTINGS } from '../db/schema'
import { requireSession } from '../middleware/requireSession.ts'

export const projectSettingsRouter = Router()

// Settings belong to a project, so only authenticated users may read or edit them.
projectSettingsRouter.use(requireSession)

projectSettingsRouter.get('/:projectId', async (req: Request, res: Response) => {
  const row = await db.query.projectSettings.findFirst({
    where: eq(projectSettings.projectId, req.params.projectId),
  })

  await res.json({ ...DEFAULT_PROJECT_SETTINGS, ...row?.settings })
})

projectSettingsRouter.patch('/:projectId', async (req: Request, res: Response) => {
  const reqSettings = req.body as Record<string, any>
  const projectId = req.params.projectId

  const existing = await db.query.projectSettings.findFirst({
    where: eq(projectSettings.projectId, projectId),
  })
  let settings = { ...DEFAULT_PROJECT_SETTINGS, ...existing?.settings }
  settings = { ...settings, ...reqSettings.settings }

  await db
    .insert(projectSettings)
    .values({ projectId, settings })
    .onConflictDoUpdate({
      target: projectSettings.projectId,
      set: { settings: settings, updatedAt: sql`CURRENT_TIMESTAMP` },
    })

  await res.json(settings)
})
