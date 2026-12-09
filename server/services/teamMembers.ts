import { and, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { teams } from '../db/schema/teams.ts'
import { users } from '../db/schema/users.ts'
import { teamMembers, ROLE, type Role } from '../db/schema/teamMembers.ts'
import { isSuperAdmin } from './admin.ts'

// The type of `tx`, the object you get inside db.transaction(async (tx) => ...).
// Looked up from db.transaction itself so it always matches the database driver.
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Anything we can run queries on: the normal db, or a transaction.
// Lets insertTeamMember be used both on its own and inside createTeam's transaction.
type DbOrTx = typeof db | Tx

// Roles allowed to manage a team (add people, edit its details). A Set makes the
// permission check a simple CAN_MANAGE_MEMBERS.has(role), and <Role> stops typos in role names.
export const CAN_MANAGE_MEMBERS = new Set<Role>([ROLE.PROJECT_MANAGER, ROLE.ADMIN])

export function insertTeamMember(conn: DbOrTx, teamId: string, userId: string, role: Role) {
  return conn.insert(teamMembers).values({ teamId, userId, role }).onConflictDoNothing().returning()
}

export type RemoveMemberResult = 'removed' | 'not_member' | 'is_owner'

/**
 * Remove a user from a team. Permission checks are the caller's job (only admins may do this).
 * The owner can't be removed; they must transfer ownership first. Because the owner is
 * always an admin, this also guarantees every team keeps at least one admin.
 * NOTE: if a "change role" feature is added, it must refuse to demote the owner,
 * or that guarantee breaks.
 */
export function removeTeamMember(teamId: string, userId: string): RemoveMemberResult {
  return db.transaction((tx) => {
    const isThisMember = and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId))

    const member = tx.select({ role: teamMembers.role }).from(teamMembers).where(isThisMember).get()
    if (!member) return 'not_member'

    const team = tx.select({ ownerId: teams.ownerId }).from(teams).where(eq(teams.id, teamId)).get()
    if (team?.ownerId === userId) return 'is_owner'

    tx.delete(teamMembers).where(isThisMember).run()
    return 'removed'
  })
}

export type CandidateResult =
  | {
      status: 'found'
      user: { userId: string; firstName: string; lastName: string; email: string }
    }
  | { status: 'not_found' }
  | { status: 'already_member' }

/**
 * Look up someone to add to a team by their exact email. Permission checks are the caller's job.
 * Returns only public details, never the password.
 */
export function findCandidateByEmail(teamId: string, email: string): CandidateResult {
  // Emails are stored trimmed and lowercased (see the users route), so match that.
  const user = db
    .select({
      userId: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
    })
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()))
    .get()
  if (!user) return { status: 'not_found' }

  const membership = db
    .select({ role: teamMembers.role })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, user.userId)))
    .get()
  if (membership) return { status: 'already_member' }

  return { status: 'found', user }
}

export async function addUserToTeam(
  actingUserId: string,
  teamId: string,
  userId: string,
  role: Role = ROLE.DEVELOPER,
) {
  const [actor] = await db
    .select({ role: teamMembers.role })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, actingUserId)))
    .limit(1)

  const superAdmin = isSuperAdmin(actingUserId)

  if ((!actor || !CAN_MANAGE_MEMBERS.has(actor.role)) && !superAdmin) {
    throw new Error('You are not authorized to add this user to this team')
  }

  if (role === ROLE.ADMIN && actor?.role !== ROLE.ADMIN && !superAdmin) {
    throw new Error('You are not authorized to promote this user to admin')
  }

  const [team] = await db.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).limit(1)
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1)

  if (!team || !user) {
    throw new Error('Team or user not found')
  }

  const [member] = await insertTeamMember(db, teamId, userId, role)
  if (!member) {
    throw new Error('User is already a member of this team')
  }

  return member
}
