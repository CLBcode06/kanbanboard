// Typed wrapper around the API. Types come straight from the DB models.
import type {
  Column,
  NewPost,
  NewProject,
  NewUser,
  Post,
  Project,
  User,
  UserWithPosts,
  UserSettings,
  ProjectSettings,
} from '../server/db/schema'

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
  getUser: (id: string) => request<UserWithPosts>(`/api/users/${id}`),
  getUsers: () => request<UserWithPosts[]>('/api/users'),
  createUser: (data: Pick<NewUser, 'firstName' | 'lastName' | 'email' | 'password'>) =>
    request<User>('/api/users', { method: 'POST', body: JSON.stringify(data) }),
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

  // Projects: pass an ownerId to list only that user's projects
  getProjects: (ownerId?: string) =>
    request<Project[]>(
      ownerId ? `/api/projects?ownerId=${encodeURIComponent(ownerId)}` : '/api/projects',
    ),
  createProject: (data: Pick<NewProject, 'name' | 'ownerId'>) =>
    request<Project>('/api/projects', { method: 'POST', body: JSON.stringify(data) }),

  getColumns: (projectId: string) => request<Column[]>(`/api/columns/${projectId}`),
  getProject: (projectId: string) =>
    request<Project & { columns: Column[] }>(`/api/projects/${projectId}`),
  getIssues: (columnId: string) => request<any[]>(`/api/issues/${columnId}`),
}
