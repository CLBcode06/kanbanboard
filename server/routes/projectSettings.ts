import { Router } from 'express'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { projectSettings, DEFAULT_PROJECT_SETTINGS } from '../db/schema/index.ts'
import type { SettingsValues } from '../types/settings.ts'
import { requireSession } from '../middleware/requireSession.ts'
import { getProjectRole } from '../services/projectMembers.ts'
import { can, PROJECT_PERMISSIONS } from '../services/projectPermissions.ts'

export const projectSettingsRouter = Router()

// Settings belong to a project, so only authenticated users may read or edit them.
projectSettingsRouter.use(requireSession)

projectSettingsRouter.get('/:projectId', async (req, res) => {
  const projectId = req.params.projectId

  // Only users who are members of this specific project may read its settings.
  const role = getProjectRole(projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const row = await db.query.projectSettings.findFirst({
    where: eq(projectSettings.projectId, projectId),
  })

  return res.json({ ...DEFAULT_PROJECT_SETTINGS, ...row?.settings })
})

projectSettingsRouter.patch('/:projectId', async (req, res) => {
  const reqSettings = req.body as { settings?: SettingsValues }
  const projectId = req.params.projectId

  // Only users who are members of this specific project may edit its settings.
  const role = getProjectRole(projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  // Check that the user's project role allows them to edit project settings.
  if (!can(role, PROJECT_PERMISSIONS.EDIT_PROJECT)) {
    return res.status(403).json({ error: 'You are not allowed to change project settings' })
  }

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

  return res.json(settings)
})
