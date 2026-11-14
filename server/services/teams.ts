import { db } from "../db/index.ts"
import { teams } from '../db/schema/teams.ts'
import { teamMembers, ROLE } from "../db/schema/teamMembers.ts"


export async function createTeam(
    ownerId: string,
    input: { title: string; description: string },
) {
    return db.transaction(async (tx) => {
        const [team] = await tx
            .insert(teams)
            .values({ title: input.title, description: input.description, ownerId: ownerId})
            .returning()

        await tx.insert(teamMembers).values({
            teamId: team.id,
            userId: ownerId,
            role: ROLE.ADMIN,
        })

        return team;
    })
}
