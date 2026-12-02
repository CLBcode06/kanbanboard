// All relations live here so the table files never import each other in a circle.
import { relations } from 'drizzle-orm'
import { columns } from './columns.ts'
import { projects } from './projects.ts'
import { issues } from './issues.ts'
import { types } from './types.ts'
// import { icons } from './icons.ts'

export const projectsRelations = relations(projects, ({ many }) => ({
  columns: many(columns),
}))

export const columnsRelations = relations(columns, ({ one, many }) => ({
  project: one(projects, { fields: [columns.projectId], references: [projects.id] }),
  issues: many(issues),
}))

export const issuesRelations = relations(issues, ({ one }) => ({
  column: one(columns, { fields: [issues.columnId], references: [columns.id] }),
  type: one(types, { fields: [issues.typeId], references: [types.id] }),
}))

// Combined types for queries that use `with: { ... }`
export type ProjectWithColumns = typeof projects.$inferSelect & {
  columns: (typeof columns.$inferSelect)[]
}
export type ColumnWithProject = typeof columns.$inferSelect & {
  project: typeof projects.$inferSelect
}
export type ColumnWithIssues = typeof columns.$inferSelect & {
  issues: (typeof issues.$inferSelect)[]
}
