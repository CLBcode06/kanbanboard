
import { beforeEach, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'

import { db, resetDb } from '../test/testDb.ts'
import { posts, users } from './schema/index.ts'

// These tests use the real migrations against an in-memory SQLite database.

beforeEach(() => resetDb())

async function addUser(email = 'ada@example.com') {
  const [user] = await db
      .insert(users)
      .values({
        firstName: 'Ada',
        lastName: 'Lovelace',
        email,
        password: 'hashed-password',
      })
      .returning()

  return user
}

describe('users table', () => {
  it('generates a UUID id and createdAt automatically', async () => {
    const user = await addUser()

    expect(user.id).toEqual(expect.any(String))
    expect(user.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
    expect(user.createdAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
  })

  it('rejects a duplicate email', async () => {
    await addUser('same@example.com')

    await expect(addUser('same@example.com')).rejects.toThrow()
  })

  it('rejects a missing required field', () => {
    let caughtError: unknown

    try {
      db.run(sql`
        INSERT INTO users (id, last_name, email, password)
        VALUES (
                 ${randomUUID()},
                 'Lovelace',
                 'missing@example.com',
                 'hashed-password'
               )
      `)
    } catch (error) {
      caughtError = error
    }

    expect(caughtError).toBeDefined()

    const drizzleError = caughtError as Error & { cause?: Error }

    expect(drizzleError.cause?.message).toContain(
        'NOT NULL constraint failed: users.first_name',
    )
  })
})

describe('posts table', () => {
  it('has sensible defaults: empty body and unpublished', async () => {
    const user = await addUser()

    const [post] = await db
        .insert(posts)
        .values({
          title: 'Hi',
          authorId: user.id,
        })
        .returning()

    expect(post).toMatchObject({
      title: 'Hi',
      body: '',
      published: false,
      authorId: user.id,
    })
  })

  it('stores published as a boolean', async () => {
    const user = await addUser()

    const [post] = await db
        .insert(posts)
        .values({
          title: 'Hi',
          authorId: user.id,
          published: true,
        })
        .returning()

    expect(post.published).toBe(true)
  })

  it('rejects a post whose author does not exist', async () => {
    await expect(
        db.insert(posts).values({
          title: 'Orphan',
          authorId: randomUUID(),
        }),
    ).rejects.toThrow()
  })

  it('deletes posts when their author is deleted', async () => {
    const user = await addUser()

    await db.insert(posts).values({
      title: 'Hi',
      authorId: user.id,
    })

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

    expect(result?.posts.map((post) => post.title).sort()).toEqual([
      'One',
      'Two',
    ])
  })

  it('loads a post with its author', async () => {
    const user = await addUser()

    const [post] = await db
        .insert(posts)
        .values({
          title: 'One',
          authorId: user.id,
        })
        .returning()

    const result = await db.query.posts.findFirst({
      where: eq(posts.id, post.id),
      with: { author: true },
    })

    expect(result?.author).toMatchObject({
      id: user.id,
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    })
  })
})
