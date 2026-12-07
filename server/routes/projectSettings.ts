import { Router } from 'express'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { projectSettings, DEFAULT_PROJECT_SETTINGS } from '../db/schema/index.ts'
import { requireSession } from '../middleware/requireSession.ts'
import type { SettingsValues } from '../types/settings.ts'

export const projectSettingsRouter = Router()

// Settings belong to a project, so only authenticated users may read or edit them.
projectSettingsRouter.use(requireSession)

projectSettingsRouter.get('/:projectId', async (req, res) => {
  const row = await db.query.projectSettings.findFirst({
    where: eq(projectSettings.projectId, req.params.projectId),
  })

  res.json({ ...DEFAULT_PROJECT_SETTINGS, ...row?.settings })
})

projectSettingsRouter.patch('/:projectId', async (req, res) => {
  const reqSettings = req.body as SettingsValues
  const projectId = req.params.projectId

  const existing = await db.query.projectSettings.findFirst({
    where: eq(projectSettings.projectId, projectId),
  })
  let settings = { ...DEFAULT_PROJECT_SETTINGS, ...existing?.settings }
  settings = { ...settings, ...reqSettings }

  await db
    .insert(projectSettings)
    .values({ projectId, settings })
    .onConflictDoUpdate({
      target: projectSettings.projectId,
      set: { settings: settings, updatedAt: sql`CURRENT_TIMESTAMP` },
    })

  res.json(settings)
})
