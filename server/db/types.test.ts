import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import { users } from './schema/users.ts'
import { projects } from './schema/projects.ts'
import { types } from './schema/types.ts'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

beforeEach(() => {
  resetDb()
})

async function seedProject(projectId = 'proj-1') {
  await db.insert(users).values({
    id: 'user-1',
    email: 'alan@example.com',
    firstName: 'Alan',
    lastName: 'Turing',
    password: 'hashed-pw',
  })

  const [project] = await db
    .insert(projects)
    .values({
      id: projectId,
      name: 'Issue Tracker',
      ownerId: 'user-1',
    })
    .returning()

  return project
}

describe('types schema', () => {
  it('inserts an issue type with an auto-generated UUID when id is omitted', async () => {
    const project = await seedProject()

    const [created] = await db
      .insert(types)
      .values({
        title: 'Bug',
        projectId: project.id,
        colourHex: 0xef4444,
      })
      .returning()

    expect(created.id).toMatch(UUID_REGEX)
    expect(created.title).toBe('Bug')
    expect(created.projectId).toBe(project.id)
    expect(created.colourHex).toBe(0xef4444)
  })

  it('supports querying and updating title and colourHex', async () => {
    const project = await seedProject()

    await db.insert(types).values({
      id: 'type-task',
      title: 'Task',
      projectId: project.id,
      colourHex: 0x3b82f6,
    })

    await db
      .update(types)
      .set({ title: 'Feature', colourHex: 0x10b981 })
      .where(eq(types.id, 'type-task'))

    const [updated] = await db.select().from(types).where(eq(types.id, 'type-task'))
    expect(updated.title).toBe('Feature')
    expect(updated.colourHex).toBe(0x10b981)
  })

  it('enforces NOT NULL constraints on title, projectId, and colourHex', async () => {
    const project = await seedProject()

    await expect(
      db.insert(types).values({
        title: null as unknown as string,
        projectId: project.id,
        colourHex: 0x3b82f6,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: types\.title/)

    await expect(
      db.insert(types).values({
        title: 'Task',
        projectId: null as unknown as string,
        colourHex: 0x3b82f6,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: types\.project_id/)

    await expect(
      db.insert(types).values({
        title: 'Task',
        projectId: project.id,
        colourHex: null as unknown as number,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: types\.colour_hex/)
  })

  it('enforces foreign key on projectId and cascades when parent project is deleted', async () => {
    await expect(
      db.insert(types).values({
        title: 'Orphan Type',
        projectId: 'missing-project',
        colourHex: 0x3b82f6,
      }),
    ).rejects.toThrow(/FOREIGN KEY constraint failed/)

    const project = await seedProject()
    await db.insert(types).values({
      id: 'type-cascade',
      title: 'Spike',
      projectId: project.id,
      colourHex: 0x8b5cf6,
    })

    await db.delete(projects).where(eq(projects.id, project.id))
    expect(await db.select().from(types)).toHaveLength(0)
  })
})
