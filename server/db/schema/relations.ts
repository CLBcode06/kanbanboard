// All relations live here so the table files never import each other in a circle.
import { relations } from 'drizzle-orm'
import { posts, type Post } from './posts.ts'
import { users, type User } from './users.ts'

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
}))

export const postsRelations = relations(posts, ({ one }) => ({
  author: one(users, { fields: [posts.authorId], references: [users.id] }),
}))

// Combined types for queries that use `with: { ... }`
export type UserWithPosts = User & { posts: Post[] }
export type PostWithAuthor = Post & { author: User }
