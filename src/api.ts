
// Typed wrapper around the API.
// Types come directly from the database models.
import type {
  NewPost,
  NewUser,
  Post,
  User,
  UserWithPosts,
} from '../server/db/schema'

async function request<T>(
    url: string,
    options: RequestInit = {},
): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? `Request failed (${res.status})`)
  }

  return (res.status === 204 ? undefined : await res.json()) as T
}

export const api = {
  // Retrieve all users and their posts.
  getUsers: () => request<UserWithPosts[]>('/api/users'),

  // Create a user using the UUID-based schema.
  createUser: (
      data: Pick<NewUser, 'firstName' | 'lastName' | 'email' | 'password'>,
  ) =>
      request<User>('/api/users', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

  // Delete a user by UUID.
  deleteUser: (id: string) =>
      request<void>(`/api/users/${id}`, {
        method: 'DELETE',
      }),

  // Create a post.
  createPost: (
      data: Pick<NewPost, 'title' | 'body' | 'authorId'>,
  ) =>
      request<Post>('/api/posts', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

  // Change whether a post is published.
  setPublished: (id: number, published: boolean) =>
      request<Post>(`/api/posts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ published }),
      }),

  // Delete a post.
  deletePost: (id: number) =>
      request<void>(`/api/posts/${id}`, {
        method: 'DELETE',
      }),
}
