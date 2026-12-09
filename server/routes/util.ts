import { db } from '../db/index.ts'
import { eq } from 'drizzle-orm'
import { DEFAULT_USER_SETTINGS, userSettings } from '../db/schema/index.ts'
import type { SettingValue } from '../types/settings.ts'

export function getUserSetting(userId: string, setting: string): SettingValue | null {
  const row = db.query.userSettings
    .findFirst({
      where: eq(userSettings.userId, userId),
    })
    .sync()
  return { ...DEFAULT_USER_SETTINGS, ...row?.settings }[setting] ?? null
}
