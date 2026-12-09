import { describe, expect, it } from 'vitest'
import {
  can,
  permissionsFor,
  PERMISSIONS_BY_ROLE,
  PROJECT_PERMISSIONS,
} from './projectPermissions.ts'

describe('projectPermissions', () => {
  it('denies every permission to a non-member (undefined role)', () => {
    expect(can(undefined, PROJECT_PERMISSIONS.VIEW_PROJECT)).toBe(false)
    expect(can(undefined, PROJECT_PERMISSIONS.MOVE_ISSUES)).toBe(false)
    expect(can(undefined, PROJECT_PERMISSIONS.CREATE_ISSUES)).toBe(false)
    expect(can(undefined, PROJECT_PERMISSIONS.DELETE_PROJECT)).toBe(false)
    expect(permissionsFor(undefined)).toEqual([])
  })

  it('grants the Admin every permission', () => {
    for (const permission of Object.values(PROJECT_PERMISSIONS)) {
      expect(can('admin', permission), `admin should have ${permission}`).toBe(true)
    }
  })

  it('Project Manager has every operational permission except deleting the project', () => {
    for (const permission of Object.values(PROJECT_PERMISSIONS)) {
      const expected = permission !== PROJECT_PERMISSIONS.DELETE_PROJECT
      expect(can('project_manager', permission), `pm ${permission}`).toBe(expected)
    }
  })

  it('Senior Developer can create issues but cannot manage the project (revised matrix)', () => {
    for (const permission of [
      PROJECT_PERMISSIONS.VIEW_PROJECT,
      PROJECT_PERMISSIONS.MOVE_ISSUES,
      PROJECT_PERMISSIONS.ASSIGN_ISSUES,
      PROJECT_PERMISSIONS.EDIT_ISSUES,
      PROJECT_PERMISSIONS.DELETE_ISSUES,
      PROJECT_PERMISSIONS.CREATE_ISSUES, // revised requirement
    ]) {
      expect(can('senior_developer', permission), `senior ${permission}`).toBe(true)
    }
    for (const permission of [
      PROJECT_PERMISSIONS.EDIT_PROJECT,
      PROJECT_PERMISSIONS.MANAGE_TEAMS,
      PROJECT_PERMISSIONS.MANAGE_MEMBERS,
      PROJECT_PERMISSIONS.DELETE_PROJECT,
    ]) {
      expect(can('senior_developer', permission), `senior should not have ${permission}`).toBe(
        false,
      )
    }
  })

  it('Developer can only view and move issues', () => {
    expect(can('developer', PROJECT_PERMISSIONS.VIEW_PROJECT)).toBe(true)
    expect(can('developer', PROJECT_PERMISSIONS.MOVE_ISSUES)).toBe(true)
    for (const permission of [
      PROJECT_PERMISSIONS.CREATE_ISSUES,
      PROJECT_PERMISSIONS.ASSIGN_ISSUES,
      PROJECT_PERMISSIONS.EDIT_ISSUES,
      PROJECT_PERMISSIONS.DELETE_ISSUES,
      PROJECT_PERMISSIONS.EDIT_PROJECT,
      PROJECT_PERMISSIONS.MANAGE_TEAMS,
      PROJECT_PERMISSIONS.MANAGE_MEMBERS,
      PROJECT_PERMISSIONS.DELETE_PROJECT,
    ]) {
      expect(can('developer', permission), `developer should not have ${permission}`).toBe(false)
    }
    expect(permissionsFor('developer')).toEqual([
      PROJECT_PERMISSIONS.VIEW_PROJECT,
      PROJECT_PERMISSIONS.MOVE_ISSUES,
    ])
  })

  it('permissionsFor returns the full lists in the documented order', () => {
    expect(permissionsFor('admin')).toEqual(PERMISSIONS_BY_ROLE.admin)
    expect(permissionsFor('project_manager')).toEqual(PERMISSIONS_BY_ROLE.project_manager)
    expect(permissionsFor('senior_developer')).toEqual(PERMISSIONS_BY_ROLE.senior_developer)
  })
})
