// Typed wrapper around the API. Types come straight from the DB models.
import type {
  AnchorLink,
  NewPost,
  NewUser,
  Post,
  User,
  UserWithPosts,
  UserSettings,
  ProjectSettings,
  Column,
  Project,
  Issue
} from '../server/db/schema'

export type ProjectWithColumns = Project & {
  columns?: Column[]
}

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

type LoginResponse = {
  user: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'createdAt'>
}

export const api = {
  getUser: (id: string) => request<UserWithPosts>(`/api/users/${id}`),
  getUsers: () => request<UserWithPosts[]>('/api/users'),
  createUser: (data: Pick<NewUser, 'firstName' | 'lastName' | 'email' | 'password'>) =>
    request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
  login: (data: Pick<NewUser, 'email' | 'password'>) =>
      request<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  deleteUser: (id: string) => request<void>(`/api/users/${id}`, { method: 'DELETE' }),

  createPost: (data: Pick<NewPost, 'title' | 'body' | 'authorId'>) =>
    request<Post>('/api/posts', { method: 'POST', body: JSON.stringify(data) }),
  setPublished: (id: number, published: boolean) =>
    request<Post>(`/api/posts/${id}`, { method: 'PATCH', body: JSON.stringify({ published }) }),
  deletePost: (id: number) => request<void>(`/api/posts/${id}`, { method: 'DELETE' }),

  getUserSettings: (userId: string) => request<UserSettings>(`/api/user-settings/${userId}`),
  updateUserSettings: (userId: string, settings: Record<string, any>) =>
    request<Record<string, any>>(`/api/user-settings/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ settings }),
    }).catch((e) => {
      console.error('request failed:', e)
      throw e
    }),

  getProjectSettings: (projectId: string) =>
    request<ProjectSettings>(`/api/project-settings/${projectId}`),
  updateProjectSettings: (projectId: string, settings: Record<string, any>) =>
    request<Record<string, any>>(`/api/project-settings/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify({ settings }),
    }).catch((e) => {
      console.error('request failed:', e)
      throw e
    }),


  // Kanban board related
  getColumns: (projectId: string) =>
    request<Column[]>(`/api/columns/${projectId}`),
  getProject: (projectId: string) =>
    request<ProjectWithColumns>(`/api/projects/${projectId}`),
  getIssues: (columnId: string) =>
    request<Issue[]>(`/api/issues/${columnId}`),

  createIssue: (data: {
    name: string
    description: string
    context: string
    columnId: string
    typeId: string
    importanceWeight?: number
    dueDate?: string | null
  }) =>
    request<Issue>('/api/issues', { method: 'POST', body: JSON.stringify(data) }),
  updateIssue: (id: string, data: Partial<Issue>) =>
    request<Issue>(`/api/issues/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteIssue: (id: string) =>
    request<void>(`/api/issues/${id}`, { method: 'DELETE' }),

    getAnchorLinks: (projectId: string) => request<AnchorLink[]>(`/api/anchor-links/${projectId}`),
    updateAnchorLink: (id: string, data: { link?: string; title?: string }) =>
        request<AnchorLink>(`/api/anchor-links/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
    }),
}
