import { Router } from 'express'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { userSettings, DEFAULT_USER_SETTINGS } from '../db/schema/index.ts'
import type { SettingsValues } from '../types/settings.ts'
import { requireSession } from '../middleware/requireSession.ts'

export const userSettingsRouter = Router()

// User settings are private, so only authenticated users may read or edit them.
userSettingsRouter.use(requireSession)

userSettingsRouter.get('/:userId', async (req, res) => {
  const row = await db.query.userSettings.findFirst({
    where: eq(userSettings.userId, req.params.userId),
  })

  res.json({ ...DEFAULT_USER_SETTINGS, ...row?.settings })
})

userSettingsRouter.get('/:userId/:setting', async (req, res) => {
  const row = await db.query.userSettings.findFirst({
    where: eq(userSettings.userId, req.params.userId),
  })

  res.json({ ...DEFAULT_USER_SETTINGS, ...row?.settings }[req.params.setting] ?? null)
})

userSettingsRouter.patch('/:userId', async (req, res) => {
  const reqSettings = req.body as { settings?: SettingsValues }
  const userId = req.params.userId

  const existing = await db.query.userSettings.findFirst({
    where: eq(userSettings.userId, userId),
  })
  let settings = { ...DEFAULT_USER_SETTINGS, ...existing?.settings }
  settings = { ...settings, ...reqSettings.settings }

  await db
    .insert(userSettings)
    .values({ userId, settings })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { settings: settings, updatedAt: sql`CURRENT_TIMESTAMP` },
    })

  res.json(settings)
})
