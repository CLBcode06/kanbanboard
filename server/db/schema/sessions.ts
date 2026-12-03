import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'
import { users } from './users.ts'

export const sessions = sqliteTable(
    'sessions',
    {
        id: text('id')
            .primaryKey()
            .$defaultFn(() => crypto.randomUUID()),

        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),

        token: text('token').notNull().unique(),

        createdAt: integer('created_at')
            .notNull()
            .$defaultFn(() => Date.now()),

        expiresAt: integer('expires_at').notNull(),
    },
    (table) => [index('sessions_user_id_idx').on(table.userId)],
)

export type Session = typeof sessions.$inferSelect
export type NewSession = typeof sessions.$inferInsert