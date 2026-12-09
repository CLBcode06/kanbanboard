import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { users } from '../db/schema/users.ts'

export function isSuperAdmin(userId: string): boolean {
    return db
        .select({ isSuperAdmin: users.isSuperAdmin })
        .from(users)
        .where(eq(users.id, userId))
        .get()?.isSuperAdmin === true
}
