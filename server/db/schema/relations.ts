// All relations live here so the table files never import each other in a circle.
import { relations } from 'drizzle-orm'
import { posts, type Post } from './posts.ts'
import { users, type User } from './users.ts'
import { columns } from './columns.ts'
import { projects } from './projects.ts'

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
}))

export const postsRelations = relations(posts, ({ one }) => ({
  author: one(users, { fields: [posts.authorId], references: [users.id] }),
}))

export const projectsRelations = relations(projects, ({ many }) => ({
  columns: many(columns),
}))

export const columnsRelations = relations(columns, ({ one }) => ({
  project: one(projects, { fields: [columns.projectId], references: [projects.id] }),
}))

// Combined types for queries that use `with: { ... }`
export type UserWithPosts = User & { posts: Post[] }
export type PostWithAuthor = Post & { author: User }
export type ProjectWithColumns = typeof projects.$inferSelect & {
  columns: (typeof columns.$inferSelect)[]
}
export type ColumnWithProject = typeof columns.$inferSelect & {
  project: typeof projects.$inferSelect
}
export type ProjectWithOwner = typeof projects.$inferSelect & { owner: User }
