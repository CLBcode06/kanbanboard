import { Router } from 'express'
import {eq, sql} from 'drizzle-orm'
import { db } from '../db'
import {userSettings, type NewUserSettings, DEFAULT_USER_SETTINGS} from '../db/schema'

export const userSettingsRouter = Router()

userSettingsRouter.get('/:userId', async (req: Request, res: Response) => {
    const row = await db.query.userSettings.findFirst({
        where: eq(userSettings.userId, req.params.userId)
    })

    await res.json({...DEFAULT_USER_SETTINGS, ...row?.settings})
})

userSettingsRouter.post('/', async (req: Request, res: Response) => {
    const { userId, settings } = req.body as NewUserSettings
    if (!userId || !settings) return res.status(400).json({ error: 'userId and settings are required' })

    const [userSetting] = await db.insert(userSettings).values({ userId, settings }).returning()

    res.status(201).json(userSetting)
})

userSettingsRouter.patch('/:userId', async (req: Request, res: Response) => {
    const { settings: reqSettings } = req.body as { settings: Record<string, any> }
    const userId = req.params.userId

    const existing = await db.query.userSettings.findFirst({
        where: eq(userSettings.userId, userId)
    })
    let settings = { ...DEFAULT_USER_SETTINGS, ...existing?.settings }
    settings = { ...settings, ...reqSettings }

    await db.insert(userSettings).values({ userId, settings }).onConflictDoUpdate({
        target: userSettings.userId,
        set: { settings: settings, updatedAt: sql`CURRENT_TIMESTAMP` },
    })

    await res.json(settings)
})
