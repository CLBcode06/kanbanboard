import { Router } from 'express'
import {and, eq, sql} from 'drizzle-orm'
import { db } from '../db'
import { userSettings, DEFAULT_USER_SETTINGS } from '../db/schema'
import { requireSession } from '../middleware/requireSession.ts'

export const userSettingsRouter = Router()

// User settings are private, so only authenticated users may read or edit them.
userSettingsRouter.use(requireSession)

userSettingsRouter.get('/:userId', async (req: Request, res: Response) => {
  const row = await db.query.userSettings.findFirst({
    where: eq(userSettings.userId, req.params.userId),
  })

  await res.json({ ...DEFAULT_USER_SETTINGS, ...row?.settings })
})

userSettingsRouter.get('/:userId/:setting', async (req: Request, res: Response) => {
  const row = await db.query.userSettings.findFirst({
    where: eq(userSettings.userId, req.params.userId),
  })

  await res.json({ ...DEFAULT_USER_SETTINGS, ...row?.settings }[req.params.setting] ?? null)
})

userSettingsRouter.patch('/:userId', async (req: Request, res: Response) => {
  const reqSettings = req.body as Record<string, any>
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

  await res.json(settings)
})
