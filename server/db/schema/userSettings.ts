import { sqliteTable, text } from 'drizzle-orm/sqlite-core'
import {sql} from "drizzle-orm";
import {users} from "./users.ts";

export const userSettings = sqliteTable('userSettings', {
    userId: text('user_id')
        .primaryKey()
        .references(() => users.id, { onDelete: 'cascade' }),
    settings: text('settings', { mode: 'json' })
        .$type<Partial<SettingsValues>>()
        .notNull()
        .default(sql`'{}'`),
    updatedAt: text('updated_at')
        .notNull()
        .default(sql`CURRENT_TIMESTAMP`)
        .$onUpdate(() => sql`CURRENT_TIMESTAMP`),
})

export type UserSettings = typeof userSettings.$inferSelect
export type NewUserSettings = typeof userSettings.$inferInsert