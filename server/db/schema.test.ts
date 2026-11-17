import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import {DEFAULT_USER_SETTINGS, posts, users, userSettings} from './schema'

// These tests talk to the database directly (no HTTP) to check the schema and migrations.
// testDb.ts builds the tables from the real files in drizzle/, so a schema change
// without a matching migration will fail here.

beforeEach(() => resetDb())

async function addUser(email = 'ada@example.com') {
  const [user] = await db
    .insert(users)
    .values({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email,
      password: 'test-password-hash',
    })
    .returning()

  return user
}

async function addUserSettings(settings: Record<string, any>) {
  const [row] = await db.insert(userSettings).values({
    userId: 1,
    settings: settings
  }).returning()
  return row
}

describe('users table', () => {
  it('fills in id and createdAt automatically', async () => {
    const user = await addUser()

    expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
    expect(user.createdAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })

  it('rejects a duplicate email', async () => {
    await addUser('same@example.com')
    await expect(addUser('same@example.com')).rejects.toThrow()
  })

  it('rejects a missing name', async () => {
    // @ts-expect-error Required fields are intentionally omitted to test database constraints.
    await expect(db.insert(users).values({ email: 'x@example.com' })).rejects.toThrow()
  })
})

//TODO: put the right userId in
describe('userSettings table', () => {
  it('fills in settings and createdAt automatically', async () => {
    const userSettings = await addUserSettings(DEFAULT_USER_SETTINGS)

    expect(userSettings.userId).toBe("userId here")
    expect(userSettings.settings).toMatchObject(DEFAULT_USER_SETTINGS)
    expect(userSettings.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })

  it('gets the settings', async () => {
    await expect(
        db.query.userSettings.findFirst({
          where: eq(userSettings.userId, "userId here")
        }).settings
    ).toMatchObject(DEFAULT_USER_SETTINGS)
  })
})

describe('posts table', () => {
  it('has sensible defaults: empty body, unpublished', async () => {
    const user = await addUser()

    const [post] = await db.insert(posts).values({ title: 'Hi', authorId: user.id }).returning()

    expect(post).toMatchObject({ title: 'Hi', body: '', published: false, authorId: user.id })
  })

  it('stores published as a real boolean', async () => {
    const user = await addUser()
    const [post] = await db
      .insert(posts)
      .values({ title: 'Hi', authorId: user.id, published: true })
      .returning()

    expect(post.published).toBe(true)
  })

  it('rejects a post whose author does not exist (foreign key)', async () => {
    await expect(
      db.insert(posts).values({
        title: 'Orphan',
        authorId: '00000000-0000-4000-8000-000000000000',
      }),
    ).rejects.toThrow()
  })

  it('is deleted along with its author (ON DELETE CASCADE)', async () => {
    const user = await addUser()
    await db.insert(posts).values({ title: 'Hi', authorId: user.id })

    await db.delete(users).where(eq(users.id, user.id))

    expect(await db.select().from(posts)).toEqual([])
  })
})

describe('relations', () => {
  it('loads a user with their posts', async () => {
    const user = await addUser()
    await db.insert(posts).values([
      { title: 'One', authorId: user.id },
      { title: 'Two', authorId: user.id },
    ])

    const result = await db.query.users.findFirst({
      where: eq(users.id, user.id),
      with: { posts: true },
    })

    expect(result!.posts.map((p) => p.title).sort()).toEqual(['One', 'Two'])
  })

  it('loads a post with its author', async () => {
    const user = await addUser()
    const [post] = await db.insert(posts).values({ title: 'One', authorId: user.id }).returning()

    const result = await db.query.posts.findFirst({
      where: eq(posts.id, post.id),
      with: { author: true },
    })

    expect(result!.author).toMatchObject({ id: user.id, email: 'ada@example.com' })
  })
})
