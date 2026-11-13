import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { userSettings, type NewUserSettings } from '../db/schema/index.ts'

export const userSettingsRouter = Router()

userSettingsRouter.post('/', async (req, res) => {
    const { userId, settings } = req.body as NewUserSettings
    if (!userId || !settings) return res.status(400).json({ error: 'userId and settings are required' })
    const [userSetting] = await db.insert(userSettings).values({ userId, settings }).returning()
    res.status(201).json(userSetting)
})

userSettingsRouter.patch('/:userId', async (req, res) => {
    const { settings } = req.body as { settings: string }
    const [userSetting] = await db
        .update(userSettings)
        .set({ settings })
        .where(eq(userSettings.id, Text(req.params.userId)))
        .returning()
    if (!userSetting) return res.status(404).json({ error: 'Post not found' })
    res.json(post)
})