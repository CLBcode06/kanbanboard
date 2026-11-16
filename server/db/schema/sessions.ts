
import { sql } from 'drizzle-orm'
import {
    index,
    integer,
    sqliteTable,
    text,
} from 'drizzle-orm/sqlite-core'

import { users } from './users.ts'

export const sessions = sqliteTable(
    'auth_sessions',
    {
        // SHA-256 hash of the browser's session token.
        // The original token is never stored in the database.
        tokenHash: text('token_hash').primaryKey(),

        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),

        // Unix timestamps in milliseconds.
        expiresAt: integer('expires_at').notNull(),

        createdAt: integer('created_at')
            .notNull()
            .default(sql`(unixepoch() * 1000)`),
    },
    (table) => [
        index('auth_sessions_user_id_idx').on(table.userId),
        index('auth_sessions_expires_at_idx').on(table.expiresAt),
    ],
)
