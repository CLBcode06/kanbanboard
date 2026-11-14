import { and, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { teams } from '../db/schema/teams.ts'
import { users } from '../db/schema/users.ts'
import { teamMembers, ROLE, type Role } from '../db/schema/teamMembers.ts'

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
type DbOrTx = typeof db | Tx

const CAN_MANAGE_MEMBERS = new Set<Role>([ROLE.PROJECT_MANAGER, ROLE.ADMIN])

export function insertTeamMember(
    conn: DbOrTx,
    teamId: string,
    userId: string,
    role: Role,
) {
    return conn
        .insert(teamMembers)
        .values({ teamId, userId, role })
        .onConflictDoNothing()
        .returning()
}

export async function addUserToTeam(
    actingUserId: string,
    teamId: string,
    userId: string,
    role: Role,
) {
    const [actor] = await db
        .select({ role: teamMembers.role})
        .from(teamMembers)
        .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, actingUserId)))
        .limit(1)

    if (!actor || !CAN_MANAGE_MEMBERS.has(actor.role)) {
        throw new Error('You are not authorized to add this user to this team')
    }

    if (role === ROLE.ADMIN && actor.role !== ROLE.ADMIN) {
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