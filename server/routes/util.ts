import {db} from "../db";
import {eq} from "drizzle-orm";
import {DEFAULT_USER_SETTINGS, userSettings} from "../db/schema";

export async function getUserSetting(userId: string, setting: string): any {
    const row = await db.query.userSettings.findFirst({
        where: eq(userSettings.userId, userId),
    })
    return { ...DEFAULT_USER_SETTINGS, ...row?.settings }[setting] ?? null
}