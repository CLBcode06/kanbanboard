import { beforeEach, describe, expect, it, vi } from 'vitest'
import { asc, eq } from 'drizzle-orm'
import { db, resetDb } from '../testDb.ts'
import { users } from '../../db/schema/users.ts'
import { projects } from '../../db/schema/projects.ts'
import { anchorLinks } from '../../db/schema/index.ts'
import { createDefaultAnchorLinks, DEFAULT_ANCHOR_LINKS } from '../../services/anchorLinks.ts'

vi.mock('../../db/index.ts', () => import('../testDb.ts'))

beforeEach(() => {
  resetDb()
})

async function makeProject(email: string) {
  const [owner] = await db
    .insert(users)
    .values({ firstName: 'Test', lastName: 'User', email, password: 'test-password' })
    .returning()
  const [project] = await db
    .insert(projects)
    .values({ name: 'Board', ownerId: owner.id })
    .returning()
  return project
}

function linksFor(projectId: string) {
  return db
    .select()
    .from(anchorLinks)
    .where(eq(anchorLinks.projectId, projectId))
    .orderBy(asc(anchorLinks.position))
}

describe('DEFAULT_ANCHOR_LINKS', () => {
  it('lists the four default titles in order', () => {
    expect([...DEFAULT_ANCHOR_LINKS]).toEqual(['Presentation', 'Demo', 'Report', 'Documentation'])
  })
})

describe('createDefaultAnchorLinks', () => {
  it('creates the four default links for the project, in order', async () => {
    const project = await makeProject('a@example.com')

    createDefaultAnchorLinks(db, project.id).all()

    const links = await linksFor(project.id)
    expect(links.map((l) => l.title)).toEqual([...DEFAULT_ANCHOR_LINKS])
    expect(links.map((l) => l.position)).toEqual([0, 1, 2, 3])
  })

  it('starts every link with an empty url', async () => {
    const project = await makeProject('a@example.com')

    createDefaultAnchorLinks(db, project.id).all()

    const links = await linksFor(project.id)
    expect(links.every((l) => l.link === '')).toBe(true)
  })

  it('returns the rows it created', async () => {
    const project = await makeProject('a@example.com')

    const created = createDefaultAnchorLinks(db, project.id).all()

    expect(created).toHaveLength(4)
    expect(created.every((l) => l.projectId === project.id && l.id)).toBe(true)
  })

  it('only adds links to the given project', async () => {
    const first = await makeProject('a@example.com')
    const second = await makeProject('b@example.com')

    createDefaultAnchorLinks(db, first.id).all()

    expect(await linksFor(first.id)).toHaveLength(4)
    expect(await linksFor(second.id)).toHaveLength(0)
  })

  it('is rolled back with the transaction it runs in', async () => {
    const project = await makeProject('a@example.com')

    expect(() =>
      db.transaction((tx) => {
        createDefaultAnchorLinks(tx, project.id).all()
        throw new Error('something later in the transaction failed')
      }),
    ).toThrow('something later')

    expect(await linksFor(project.id)).toHaveLength(0)
  })

  it('fails when the project does not exist', () => {
    expect(() => createDefaultAnchorLinks(db, 'missing-project').all()).toThrow()
  })

  it('deletes the links when the project is deleted', async () => {
    const project = await makeProject('a@example.com')
    createDefaultAnchorLinks(db, project.id).all()

    await db.delete(projects).where(eq(projects.id, project.id))

    expect(await linksFor(project.id)).toHaveLength(0)
  })
})
