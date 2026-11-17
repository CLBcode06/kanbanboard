import type { NewPost, NewUser, Post, User, UserWithPosts, Column, Project } from '../server/db/schema'

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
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
  getUsers: () => request<UserWithPosts[]>('/api/users'),
  createUser: (data: Pick<NewUser, 'firstName' | 'lastName' | 'email' | 'password'>) =>
    request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
  deleteUser: (id: string) => request<void>(`/api/users/${id}`, { method: 'DELETE' }),

  createPost: (data: Pick<NewPost, 'title' | 'body' | 'authorId'>) =>
    request<Post>('/api/posts', { method: 'POST', body: JSON.stringify(data) }),
  setPublished: (id: number, published: boolean) =>
    request<Post>(`/api/posts/${id}`, { method: 'PATCH', body: JSON.stringify({ published }) }),
  deletePost: (id: number) => request<void>(`/api/posts/${id}`, { method: 'DELETE' }),

  getColumns: (projectId: string) =>
    request<Column[]>(`/api/columns/${projectId}`),
  getProject: (projectId: string) =>
    request<Project & { columns: Column[] }>(`/api/projects/${projectId}`),
}

