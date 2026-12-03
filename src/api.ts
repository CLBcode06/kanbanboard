
import type {
    AnchorLink,
    NewUser,
    User,
    ProjectSettings,
    Role,
    Team,
    TeamSummary,
    TeamWithMembers,
    Column,
    Project,
    Issue,
    Type,
} from '../server/db/schema'

import { sessionToken } from './stores/auth'

export type ProjectWithColumns = Project & {
    columns?: Column[]
}

type CurrentUser = Pick<
    User,
    'id' | 'firstName' | 'lastName' | 'email' | 'createdAt'
>

type CurrentUserResponse = {
    user: CurrentUser
}

async function request<T>(
    url: string,
    options: RequestInit = {},
): Promise<T> {
    const headers = new Headers(options.headers)

    headers.set('Content-Type', 'application/json')

    // Automatically include the current session token when available.
    if (sessionToken.value) {
        headers.set('Authorization', `Bearer ${sessionToken.value}`)
    }

    const res = await fetch(url, {
        ...options,
        headers,
    })

    if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? `Request failed (${res.status})`)
    }

    return (res.status === 204 ? undefined : await res.json()) as T
}

// TODO: Remove once sessions exist. The team routes identify the caller by this header.
// Content-Type is repeated because passing headers replaces request()'s default.
function asUser(userId: string) {
    return {
        'Content-Type': 'application/json',
        'x-user-id': userId,
    }
}

type TeamMember = {
    teamId: string
    userId: string
    role: Role
    joinedAt: string
}

type TeamCandidate = {
    userId: string
    firstName: string
    lastName: string
    email: string
}

type LoginResponse = {
    token: string
    user: CurrentUser
}

export const api = {
    createUser: (
        data: Pick<NewUser, 'firstName' | 'lastName' | 'email' | 'password'>,
    ) =>
        request<User>('/api/users', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    login: (data: Pick<NewUser, 'email' | 'password'>) =>
        request<LoginResponse>('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    // Retrieve the user associated with the currently stored session token.
    getCurrentUser: () =>
        request<CurrentUserResponse>('/api/auth/me'),

    deleteUser: (id: string) =>
        request<void>(`/api/users/${id}`, {
            method: 'DELETE',
        }),

    getUserSettings: (userId: string) =>
        request<Record<string, any>>(`/api/user-settings/${userId}`),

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

    // Projects page (Issue #9). The owner is always derived from the session
    // server-side, so the client never sends an ownerId.
    listProjects: () =>
        request<Project[]>('/api/projects'),

    createProject: (data: { name: string }) =>
        request<Project>('/api/projects', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    renameProject: (id: string, data: { name: string }) =>
        request<Project>(`/api/projects/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    deleteProject: (id: string) =>
        request<void>(`/api/projects/${id}`, {
            method: 'DELETE',
        }),

    getIssues: (columnId: string) =>
        request<Issue[]>(`/api/issues/${columnId}`),

    getProjectMembers: (projectId: string) =>
    request<{ id: string; name: string }[]>(`/api/projects/${projectId}/members`),

  createIssue: (data: {
        name: string
        description: string
        context: string
        columnId: string
        typeId: string
        importanceWeight?: 'low' | 'medium' | 'high' | 'critical'
    position?: number
        dueDate?: string | null
    }) =>
        request<Issue>('/api/issues', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    updateIssue: (id: string, data: Partial<Issue>) =>
        request<Issue>(`/api/issues/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    deleteIssue: (id: string) =>
        request<void>(`/api/issues/${id}`, {
            method: 'DELETE',
        }),

    getAnchorLinks: (projectId: string) =>
        request<AnchorLink[]>(`/api/anchor-links/${projectId}`),

    updateAnchorLink: (id: string, data: { link?: string; title?: string }) =>
        request<AnchorLink>(`/api/anchor-links/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    getTeams: (userId: string) =>
        request<TeamSummary[]>('/api/teams', {
            headers: asUser(userId),
        }),

    getTeam: (teamId: string, userId: string) =>
        request<TeamWithMembers>(`/api/teams/${teamId}`, {
            headers: asUser(userId),
        }),

    updateTeam: (
        teamId: string,
        userId: string,
        patch: { title?: string; description?: string },
    ) =>
        request<Team>(`/api/teams/${teamId}`, {
            method: 'PATCH',
            headers: asUser(userId),
            body: JSON.stringify(patch),
        }),

    addTeamMember: (
        teamId: string,
        userId: string,
        member: { userId: string; role?: Role },
    ) =>
        request<TeamMember>(`/api/teams/${teamId}/members`, {
            method: 'POST',
            headers: asUser(userId),
            body: JSON.stringify(member),
        }),

    removeTeamMember: (teamId: string, userId: string, memberId: string) =>
        request<void>(`/api/teams/${teamId}/members/${memberId}`, {
            method: 'DELETE',
            headers: asUser(userId),
        }),

    findTeamCandidate: (teamId: string, userId: string, email: string) =>
        request<TeamCandidate>(
            `/api/teams/${teamId}/candidates?email=${encodeURIComponent(email)}`,
            {
                headers: asUser(userId),
            },
        ),

    transferOwnership: (teamId: string, userId: string, newOwnerId: string) =>
        request<TeamWithMembers>(`/api/teams/${teamId}/owner`, {
            method: 'PATCH',
            headers: asUser(userId),
            body: JSON.stringify({ userId: newOwnerId }),
        }),
  getTypes: (projectId: string) =>
    request<Type[]>(`/api/types/${projectId}`),
}
