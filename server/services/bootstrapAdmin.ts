
import { eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { users } from '../db/schema/users.ts'
import { hashPassword } from '../utils/password.ts'

export async function bootstrapAdmin() {
    const isProduction = process.env.NODE_ENV === 'production'

    const adminEmail = (
        process.env.ADMIN_EMAIL || 'admin@local.invalid'
    ).trim().toLowerCase()

    const adminPassword = process.env.ADMIN_PASSWORD || 'admin'

    // Never allow the default development password in production.
    if (isProduction) {
        if (!process.env.ADMIN_PASSWORD || adminPassword === 'admin' || adminPassword.length < 16) {
            throw new Error(
                'Production requires ADMIN_PASSWORD to be configured with at least 16 characters.',
            )
        }
    }

    const existingUser = db
        .select()
        .from(users)
        .where(eq(users.email, adminEmail))
        .get()

    if (existingUser) {
        if (!existingUser.isSuperAdmin) {
            throw new Error(
                `The configured admin email (${adminEmail}) already belongs to a non-admin user. Choose another ADMIN_EMAIL.`,
            )
        }

        console.log('Global admin account already exists.')
        return
    }

    const hashedPassword = await hashPassword(adminPassword)

    db.insert(users)
        .values({
            firstName: 'Global',
            lastName: 'Administrator',
            email: adminEmail,
            password: hashedPassword,
            isSuperAdmin: true,
        })
        .run()

    console.log(`Global admin account created: ${adminEmail}`)
}
