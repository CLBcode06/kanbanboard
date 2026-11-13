import { sql } from 'drizzle-orm'
import {sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const ROLE = {
  DEVELOPER: 'developer',
  SENIOR_DEVELOPER: 'senior_developer',
  PROJECT_MANAGER: 'project_manager',
  ADMIN: 'admin',
} as const

export type Role = typeof ROLE[keyof typeof ROLE]

const ROLE_VALUES = Object.values(ROLE) as [Role, ...Role[]]


export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID() ),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  role: text('role', { enum: ROLE_VALUES }).notNull().default(ROLE.DEVELOPER),
  createdAt: text('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert