import { sql } from 'drizzle-orm'
import { check, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { issues } from './issues.ts'

// One row = "blockerId blocks blockedId".
// Read it one way for "what does X block", the other way for "what blocks Y".
export const issueBlockers = sqliteTable(
  'issue_blockers',
  {
    blockerId: text('blocker_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    blockedId: text('blocked_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
  },
  (t) => [
    // The same pair can't be saved twice.
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    // An issue can't block itself.
    check('issue_blockers_not_self', sql`${t.blockerId} <> ${t.blockedId}`),
  ],
)

export type IssueBlocker = typeof issueBlockers.$inferSelect
export type NewIssueBlocker = typeof issueBlockers.$inferInsert
