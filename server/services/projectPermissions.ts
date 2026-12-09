import { ROLE, type Role } from '../db/schema/teamMembers.ts'

// Project-specific permissions from the agreed matrix. This module is pure data
// and functions (no database access), so both the backend routes and the
// frontend components can import it: the backend enforces these checks on every
// request, the frontend only uses them to show/hide controls.
export const PROJECT_PERMISSIONS = {
  VIEW_PROJECT: 'view_project',
  MOVE_ISSUES: 'move_issues',
  ASSIGN_ISSUES: 'assign_issues',
  EDIT_ISSUES: 'edit_issues',
  DELETE_ISSUES: 'delete_issues',
  CREATE_ISSUES: 'create_issues',
  EDIT_PROJECT: 'edit_project',
  MANAGE_TEAMS: 'manage_teams',
  MANAGE_MEMBERS: 'manage_members',
  DELETE_PROJECT: 'delete_project',
} as const

export type ProjectPermission = (typeof PROJECT_PERMISSIONS)[keyof typeof PROJECT_PERMISSIONS]

// Higher roles inherit all permissions of lower roles.
export const PERMISSIONS_BY_ROLE: Record<Role, readonly ProjectPermission[]> = {
  [ROLE.ADMIN]: [
    PROJECT_PERMISSIONS.VIEW_PROJECT,
    PROJECT_PERMISSIONS.MOVE_ISSUES,
    PROJECT_PERMISSIONS.ASSIGN_ISSUES,
    PROJECT_PERMISSIONS.EDIT_ISSUES,
    PROJECT_PERMISSIONS.DELETE_ISSUES,
    PROJECT_PERMISSIONS.CREATE_ISSUES,
    PROJECT_PERMISSIONS.EDIT_PROJECT,
    PROJECT_PERMISSIONS.MANAGE_TEAMS,
    PROJECT_PERMISSIONS.MANAGE_MEMBERS,
    PROJECT_PERMISSIONS.DELETE_PROJECT,
  ],
  [ROLE.PROJECT_MANAGER]: [
    PROJECT_PERMISSIONS.VIEW_PROJECT,
    PROJECT_PERMISSIONS.MOVE_ISSUES,
    PROJECT_PERMISSIONS.ASSIGN_ISSUES,
    PROJECT_PERMISSIONS.EDIT_ISSUES,
    PROJECT_PERMISSIONS.DELETE_ISSUES,
    PROJECT_PERMISSIONS.CREATE_ISSUES,
    PROJECT_PERMISSIONS.EDIT_PROJECT,
    PROJECT_PERMISSIONS.MANAGE_TEAMS,
    PROJECT_PERMISSIONS.MANAGE_MEMBERS,
  ],
  [ROLE.SENIOR_DEVELOPER]: [
    PROJECT_PERMISSIONS.VIEW_PROJECT,
    PROJECT_PERMISSIONS.MOVE_ISSUES,
    PROJECT_PERMISSIONS.ASSIGN_ISSUES,
    PROJECT_PERMISSIONS.EDIT_ISSUES,
    PROJECT_PERMISSIONS.DELETE_ISSUES,
    // Revised requirement (agreed update): Senior Developers may also create
    // tasks and issues. They still cannot manage projects, teams or members.
    PROJECT_PERMISSIONS.CREATE_ISSUES,
  ],
  [ROLE.DEVELOPER]: [PROJECT_PERMISSIONS.VIEW_PROJECT, PROJECT_PERMISSIONS.MOVE_ISSUES],
}

const PERMISSION_SETS: Record<Role, ReadonlySet<ProjectPermission>> = {
  [ROLE.ADMIN]: new Set(PERMISSIONS_BY_ROLE[ROLE.ADMIN]),
  [ROLE.PROJECT_MANAGER]: new Set(PERMISSIONS_BY_ROLE[ROLE.PROJECT_MANAGER]),
  [ROLE.SENIOR_DEVELOPER]: new Set(PERMISSIONS_BY_ROLE[ROLE.SENIOR_DEVELOPER]),
  [ROLE.DEVELOPER]: new Set(PERMISSIONS_BY_ROLE[ROLE.DEVELOPER]),
}

/** Whether the given project role is allowed to perform the given permission. */
export function can(role: Role | undefined, permission: ProjectPermission): boolean {
  if (!role) return false
  return PERMISSION_SETS[role].has(permission)
}

/** All permissions granted to the given role (empty for non-members). */
export function permissionsFor(role: Role | undefined): ProjectPermission[] {
  if (!role) return []
  return [...PERMISSIONS_BY_ROLE[role]]
}
