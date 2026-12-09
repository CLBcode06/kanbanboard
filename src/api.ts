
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
    ProjectMemberDetails,
    ProjectWithRole,
    AssignableProjectRole,
} from '../server/db/schema'

import { sessionToken } from './stores/auth'

export type ProjectWithColumns = Project & {
    columns?: Column[]
    role?: Role
}

// The assignee's public profile as returned by GET /api/issues/:columnId
// (same shape the users routes expose, minus the password).
export type IssueAssignee = Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'createdAt'| 'isSuperAdmin'>

// The IDs on each side of an issue's blocker links, as returned by the issue routes.
export type IssueLinks = { blockedByIds: string[]; blocksIds: string[] }

// Project Health / Pulse response returned by GET /api/project-health/:projectId.
export type ProjectHealth = {
    projectId: string
    projectName: string
    score: number | null
    status: 'healthy' | 'at-risk' | 'critical' | 'not-enough-data'
    totalIssues: number
    completedIssues: number
    overdueIssues: number
    blockedIssues: number
    recentlyCreatedIssues: number
    factors: {
        completion: number
        deadlines: number
        blockers: number
        activity: number
    }
}

// Links are optional because demo and optimistic board issues are built without them;
// issues from the server always include both lists.
export type IssueWithAssignee = Issue & Partial<IssueLinks> & { assignee?: IssueAssignee | null }

type CurrentUser = Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'createdAt' | 'isSuperAdmin'>

type CurrentUserResponse = {
    user: CurrentUser
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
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
    createUser: (data: Pick<NewUser, 'firstName' | 'lastName' | 'email' | 'password'>) =>
        request<User>('/api/users', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

  updateUser: (userId: string, data: Record<string, any>) => {
      return request<User>(`/api/users/${userId}`, {
          method: 'PATCH',
          body: JSON.stringify(data)
      }).catch((e) => {
          console.error('request failed:', e)
          throw e
      }) },

    login: (data: Pick<NewUser, 'email' | 'password'>) =>
        request<LoginResponse>('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    // Invalidate the current session server-side. The Authorization header
    // is attached automatically by request().
    logout: () =>
        request<void>('/api/auth/logout', {
            method: 'POST',
        }),

    // Retrieve the user associated with the currently stored session token.
    getCurrentUser: () =>
        request<CurrentUserResponse>('/api/auth/me'),

    deleteUser: (id: string) =>
        request<void>(`/api/users/${id}`, {
            method: 'DELETE',
        }),

    getUserSettings: (userId: string) => request<Record<string, any>>(`/api/user-settings/${userId}`),
    getUserSetting: (userId: string, setting: string) => request<any>(`/api/user-settings/${userId}/:${setting}`),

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
    getColumns: (projectId: string) => request<Column[]>(`/api/columns/${projectId}`),

    getProject: (projectId: string) => request<ProjectWithColumns>(`/api/projects/${projectId}`),

    // Automatically calculated Project Health / Pulse.
    getProjectHealth: (projectId: string) =>
        request<ProjectHealth>(`/api/project-health/${projectId}`),

    // Projects page (Issue #9). The owner is always derived from the session
    // server-side, so the client never sends an ownerId. Every listed project
    // includes the authenticated user's project role.
    listProjects: () => request<ProjectWithRole[]>('/api/projects'),

    createProject: (data: { name: string; teamId?: string; members?: { userId: string; role: AssignableProjectRole }[] }) =>
        request<ProjectWithRole>('/api/projects', {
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
        request<IssueWithAssignee[]>(`/api/issues/${columnId}`),

    // Project members, the owner first with isOwner + role admin.
    getProjectMembers: (projectId: string) =>
        request<ProjectMemberDetails[]>(`/api/projects/${projectId}/members`),

    // Teams associated with the project.
    getProjectTeams: (projectId: string) =>
        request<(Team & { addedAt: string })[]>(`/api/projects/${projectId}/teams`),

    // Snapshot-add a team to an existing project (Admin/Project Manager).
    addProjectTeam: (
        projectId: string,
        data: { teamId: string; members?: { userId: string; role: AssignableProjectRole }[] },
    ) =>
        request<{ added: { userId: string; role: AssignableProjectRole }[] }>(
            `/api/projects/${projectId}/teams`,
            { method: 'POST', body: JSON.stringify(data) },
        ),

    removeProjectTeam: (projectId: string, teamId: string) =>
        request<void>(`/api/projects/${projectId}/teams/${teamId}`, { method: 'DELETE' }),

    // Look up a registered user to invite by exact email.
    findProjectCandidate: (projectId: string, email: string) =>
          request<{ userId: string; firstName: string; lastName: string; email: string }>(
                `/api/projects/${projectId}/candidates?email=${encodeURIComponent(email)}`,
          ),

    addProjectMember: (projectId: string, data: { userId: string; role: AssignableProjectRole }) =>
        request<ProjectMemberDetails[]>(`/api/projects/${projectId}/members`, {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    updateProjectMember: (
        projectId: string,
        userId: string,
        data: { role: AssignableProjectRole },
    ) =>
        request<ProjectMemberDetails[]>(`/api/projects/${projectId}/members/${userId}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    removeProjectMember: (projectId: string, userId: string) =>
        request<void>(`/api/projects/${projectId}/members/${userId}`, { method: 'DELETE' }),

    // The authenticated user's role and permission list for a project.
    getProjectPermissions: (projectId: string) =>
        request<{ role: Role; permissions: string[] }>(`/api/projects/${projectId}/permissions`),

  createIssue: (data: {
    name: string
    description: string
    context: string
    columnId: string
    typeId: string
    importanceWeight?: 'low' | 'medium' | 'high' | 'critical'
    position?: number
    dueDate?: string | null
    assigneeId?: string | null
    blockedByIds?: string[]
    blocksIds?: string[]
    tool?: 'Not Selected' | 'Gemini' | 'Claude' | 'ChatGPT' | 'Copilot' | 'Multiple' | 'Other'
  }) =>
    request<Issue & IssueLinks>('/api/issues', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

    updateIssue: (id: string, data: Partial<Issue> & Partial<IssueLinks>) =>
        request<Issue & IssueLinks>(`/api/issues/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    deleteIssue: (id: string) =>
        request<void>(`/api/issues/${id}`, {
            method: 'DELETE',
        }),

    getAnchorLinks: (projectId: string) => request<AnchorLink[]>(`/api/anchor-links/${projectId}`),

    updateAnchorLink: (id: string, data: { link?: string; title?: string }) =>
        request<AnchorLink>(`/api/anchor-links/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        }),

    getTeams: () => request<TeamSummary[]>('/api/teams'),

    getTeam: (teamId: string) => request<TeamWithMembers>(`/api/teams/${teamId}`),

    createTeam: (data: { title: string; description: string }) =>
        request<Team>('/api/teams', {
            method: 'POST',
            body: JSON.stringify(data),
        }),

    updateTeam: (teamId: string, patch: { title?: string; description?: string }) =>
        request<Team>(`/api/teams/${teamId}`, {
            method: 'PATCH',
            body: JSON.stringify(patch),
        }),

    addTeamMember: (teamId: string, member: { userId: string; role?: Role }) =>
          request<TeamMember>(`/api/teams/${teamId}/members`, {
                method: 'POST',
                body: JSON.stringify(member),
          }),

  
  removeTeamMember: (teamId: string, memberId: string) =>
        request<void>(`/api/teams/${teamId}/members/${memberId}`, {
            method: 'DELETE',
        }),

    findTeamCandidate: (teamId: string, email: string) =>
        request<TeamCandidate>(`/api/teams/${teamId}/candidates?email=${encodeURIComponent(email)}`),

    transferOwnership: (teamId: string, newOwnerId: string) =>
        request<TeamWithMembers>(`/api/teams/${teamId}/owner`, {
            method: 'PATCH',
            body: JSON.stringify({ userId: newOwnerId }),
        }),

    getTypes: (projectId: string) => request<Type[]>(`/api/types/${projectId}`),
}
