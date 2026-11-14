// server/test/teamsDb.ts   (your file, so nobody else edits it)
import { db, resetDb } from './testDb.ts'
import { teamMembers } from '../db/schema/teamMembers.ts'
import { teams } from '../db/schema/teams.ts'

export function resetTeamsDb() {
    db.delete(teamMembers).run() // children first, because of the foreign keys
    db.delete(teams).run()
    resetDb() // then the shared reset (posts, users, ...)
}