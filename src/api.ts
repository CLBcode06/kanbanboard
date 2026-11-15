// Typed wrapper around the API. Types come straight from the DB models.
import type {NewPost, NewUser, NewUserSettings, Post, User, UserWithPosts, UserSettings} from '../server/db/schema'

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
  createUser: (data: Pick<NewUser, 'name' | 'email'>) =>
    request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
  deleteUser: (id: number) => request<void>(`/api/users/${id}`, { method: 'DELETE' }),

  createPost: (data: Pick<NewPost, 'title' | 'body' | 'authorId'>) =>
    request<Post>('/api/posts', { method: 'POST', body: JSON.stringify(data) }),
  setPublished: (id: number, published: boolean) =>
    request<Post>(`/api/posts/${id}`, { method: 'PATCH', body: JSON.stringify({ published }) }),
  deletePost: (id: number) => request<void>(`/api/posts/${id}`, { method: 'DELETE' }),

  getUserSettings: (userId: string) => request<UserSettings>(`/api/userSettings/${userId}`),
  createUserSettings: (data: Pick<NewUserSettings, "userId" | "settings">) =>
      request<UserSettings>("/api/userSettings", { method: 'POST', body: JSON.stringify(data) }),

  updateUserSettings: (userId: string, settings: Record<string, any>) =>
    request<Record<string, any>>(
        `/api/userSettings/${userId}`,
        { method: 'PATCH', body: JSON.stringify({ settings }) }
    ).catch(e => { console.error('request failed:', e); throw e })
}
