import { describe, expect, it } from 'vitest'
import { getTableConfig } from 'drizzle-orm/sqlite-core'
import {
  anchorLinks,
  columns,
  icons,
  issueBlockers,
  issues,
  projectMembers,
  projectSettings,
  projects,
  projectTeams,
  sessions,
  teamMembers,
  teams,
  types,
  users,
  userSettings,
} from './schema/index.ts'

describe('full schema table configurations and foreign key references', () => {
  it('resolves all foreign key reference callbacks across every schema table', () => {
    const allTables = [
      anchorLinks,
      columns,
      icons,
      issueBlockers,
      issues,
      projectMembers,
      projectSettings,
      projects,
      projectTeams,
      sessions,
      teamMembers,
      teams,
      types,
      users,
      userSettings,
    ]

    for (const table of allTables) {
      const config = getTableConfig(table)
      expect(config.columns.length).toBeGreaterThan(0)

      for (const fk of config.foreignKeys) {
        const resolved = fk.reference()
        expect(resolved.foreignTable).toBeDefined()
        expect(resolved.foreignColumns.length).toBeGreaterThan(0)
      }
    }
  })

  it('verifies key foreign key target tables for core relationships', () => {
    const issueRefs = getTableConfig(issues).foreignKeys.map((fk) => fk.reference().foreignTable)
    expect(issueRefs).toEqual([columns, users, types])

    const blockerRefs = getTableConfig(issueBlockers).foreignKeys.map(
      (fk) => fk.reference().foreignTable,
    )
    expect(blockerRefs).toEqual([issues, issues])

    const anchorRefs = getTableConfig(anchorLinks).foreignKeys.map(
      (fk) => fk.reference().foreignTable,
    )
    expect(anchorRefs).toEqual([projects])

    const projectMemberRefs = getTableConfig(projectMembers).foreignKeys.map(
      (fk) => fk.reference().foreignTable,
    )
    expect(projectMemberRefs).toEqual([projects, users])

    const projectTeamRefs = getTableConfig(projectTeams).foreignKeys.map(
      (fk) => fk.reference().foreignTable,
    )
    expect(projectTeamRefs).toEqual([projects, teams])

    const teamMemberRefs = getTableConfig(teamMembers).foreignKeys.map(
      (fk) => fk.reference().foreignTable,
    )
    expect(teamMemberRefs).toEqual([teams, users])
  })
})
