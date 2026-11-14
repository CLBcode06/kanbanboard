import { db } from '../db/index.ts'
import { teams } from '../db/schema/teams.ts'
import { ROLE } from '../db/schema/teamMembers.ts'
import { insertTeamMember } from './teamMembers.ts'

export async function createTeam(ownerId: string, input: { title: string; description: string }) {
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
