import { and, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { teams } from '../db/schema/teams.ts'
import { users } from '../db/schema/users.ts'
import { teamMembers, ROLE, type Role } from '../db/schema/teamMembers.ts'
import type { TeamSummary, TeamWithMembers } from '../db/schema/relations.ts'
import { CAN_MANAGE_MEMBERS, insertTeamMember } from './teamMembers.ts'
import { isSuperAdmin } from './admin.ts'

export function createTeam(ownerId: string, input: { title: string; description: string }) {
  return db.transaction((tx) => {
    const team = tx
      .insert(teams)
      .values({ title: input.title, description: input.description, ownerId })
      .returning()
      .get()

    if (!team) throw new Error('Failed to create team')

    insertTeamMember(tx, team.id, ownerId, ROLE.ADMIN).all()

    return team
  })
}

/** Every team the user is a member of, with the user's role in each. */

export function getTeamsForUser(userId: string): TeamSummary[] {
    if (isSuperAdmin(userId)) {
        return db
            .select({
                id: teams.id,
                title: teams.title,
                description: teams.description,
                ownerId: teams.ownerId,
                createdAt: teams.createdAt,
            })
            .from(teams)
            .orderBy(teams.title)
            .all()
            .map((team) => ({
                ...team,
                role: ROLE.ADMIN,
            }))
    }

    return db
        .select({
            id: teams.id,
            title: teams.title,
            description: teams.description,
            ownerId: teams.ownerId,
            createdAt: teams.createdAt,
            role: teamMembers.role,
        })
        .from(teams)
        .innerJoin(teamMembers, eq(teamMembers.teamId, teams.id))
        .where(eq(teamMembers.userId, userId))
        .orderBy(teams.title)
        .all()
}

/** The user's role in the team, or undefined if they are not a member (or the team doesn't exist). */
export function getMemberRole(teamId: string, userId: string): Role | undefined {
    const team = db
        .select({ id: teams.id })
        .from(teams)
        .where(eq(teams.id, teamId))
        .get()

    if (!team) return undefined

    if (isSuperAdmin(userId)) return ROLE.ADMIN

    return db
        .select({ role: teamMembers.role })
        .from(teamMembers)
        .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
        .get()?.role
}


export function canManageTeam(role: Role | undefined): boolean {
  return role !== undefined && CAN_MANAGE_MEMBERS.has(role)
}

/** A team with its members (never includes passwords), or undefined if it doesn't exist. */
export function getTeamWithMembers(teamId: string): TeamWithMembers | undefined {
  const team = db.select().from(teams).where(eq(teams.id, teamId)).get()
  if (!team) return undefined

  const members = db
    .select({
      userId: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, teamId))
    .orderBy(teamMembers.joinedAt)
    .all()

  return { ...team, members }
}

/** Update a team's details. Permission checks are the caller's job (see canManageTeam). */
export function updateTeam(teamId: string, patch: { title?: string; description?: string }) {
  return db.update(teams).set(patch).where(eq(teams.id, teamId)).returning().get()
}

export type TransferResult = 'transferred' | 'not_member' | 'already_owner'

/**
 * Hand a team's ownership to another member. Permission checks are the caller's job
 * (only the current owner may do this). The new owner becomes an admin if they aren't one,
 * which keeps the rule that the owner is always an admin. The old owner keeps their role.
 */
export function transferOwnership(teamId: string, newOwnerId: string): TransferResult {
  return db.transaction((tx) => {
    const isNewOwner = and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, newOwnerId))

    const member = tx.select({ role: teamMembers.role }).from(teamMembers).where(isNewOwner).get()
    if (!member) return 'not_member'

    const team = tx.select({ ownerId: teams.ownerId }).from(teams).where(eq(teams.id, teamId)).get()
    if (team?.ownerId === newOwnerId) return 'already_owner'

    tx.update(teams).set({ ownerId: newOwnerId }).where(eq(teams.id, teamId)).run()
    if (member.role !== ROLE.ADMIN) {
      tx.update(teamMembers).set({ role: ROLE.ADMIN }).where(isNewOwner).run()
    }
    return 'transferred'
  })
}
