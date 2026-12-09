import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import { users } from './schema/users.ts'
import { projects } from './schema/projects.ts'
import { columns } from './schema/columns.ts'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

beforeEach(() => {
  resetDb()
})

async function seedProject(projectId = 'proj-1') {
  await db.insert(users).values({
    id: 'user-1',
    email: 'ada@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    password: 'hashed-pw',
  })

  const [project] = await db
    .insert(projects)
    .values({
      id: projectId,
      name: 'Test Project',
      ownerId: 'user-1',
    })
    .returning()

  return project
}

describe('columns schema', () => {
  it('inserts a column with auto-generated UUID, default position 0, and createdAt timestamp', async () => {
    const project = await seedProject()

    const [created] = await db
      .insert(columns)
      .values({
        name: 'To Do',
        projectId: project.id,
      })
      .returning()

    expect(created.id).toMatch(UUID_REGEX)
    expect(created.name).toBe('To Do')
    expect(created.projectId).toBe(project.id)
    expect(created.position).toBe(0)
    expect(created.createdAt).toBeTruthy()
  })

  it('stores explicit position values and supports updating', async () => {
    const project = await seedProject()

    const [created] = await db
      .insert(columns)
      .values({
        id: 'col-in-progress',
        name: 'In Progress',
        projectId: project.id,
        position: 2,
      })
      .returning()

    expect(created.position).toBe(2)

    await db
      .update(columns)
      .set({ name: 'Review', position: 3 })
      .where(eq(columns.id, 'col-in-progress'))

    const [updated] = await db.select().from(columns).where(eq(columns.id, 'col-in-progress'))
    expect(updated.name).toBe('Review')
    expect(updated.position).toBe(3)
  })

  it('enforces NOT NULL constraints on name and projectId', async () => {
    const project = await seedProject()

    await expect(
      db.insert(columns).values({
        name: null as unknown as string,
        projectId: project.id,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: columns\.name/)

    await expect(
      db.insert(columns).values({
        name: 'Missing Project',
        projectId: null as unknown as string,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: columns\.project_id/)
  })

  it('enforces foreign key on projectId and cascades when parent project is deleted', async () => {
    await expect(
      db.insert(columns).values({
        name: 'Orphan Column',
        projectId: 'non-existent-project',
      }),
    ).rejects.toThrow(/FOREIGN KEY constraint failed/)

    const project = await seedProject()
    await db.insert(columns).values({
      id: 'col-1',
      name: 'Backlog',
      projectId: project.id,
    })

    await db.delete(projects).where(eq(projects.id, project.id))
    expect(await db.select().from(columns)).toHaveLength(0)
  })
})
