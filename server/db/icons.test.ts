import { beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { db, resetDb } from '../test/testDb.ts'
import { icons } from './schema/icons.ts'

beforeEach(() => {
  resetDb()
})

describe('icons schema', () => {
  it('inserts an icon with an auto-generated UUID when id is omitted', async () => {
    const [created] = await db
      .insert(icons)
      .values({
        title: 'Rocket',
        altText: 'Rocket icon',
        imageLoc: '/icons/rocket.svg',
      })
      .returning()

    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
    expect(created.title).toBe('Rocket')
    expect(created.altText).toBe('Rocket icon')
    expect(created.imageLoc).toBe('/icons/rocket.svg')
  })

  it('allows specifying an explicit id and supports querying, updating, and deleting', async () => {
    await db.insert(icons).values({
      id: 'icon-bug',
      title: 'Bug',
      altText: 'Bug icon',
      imageLoc: '/icons/bug.svg',
    })

    const [fetched] = await db.select().from(icons).where(eq(icons.id, 'icon-bug'))
    expect(fetched).toEqual({
      id: 'icon-bug',
      title: 'Bug',
      altText: 'Bug icon',
      imageLoc: '/icons/bug.svg',
    })

    await db
      .update(icons)
      .set({ title: 'Critical Bug', imageLoc: '/icons/critical-bug.svg' })
      .where(eq(icons.id, 'icon-bug'))

    const [updated] = await db.select().from(icons).where(eq(icons.id, 'icon-bug'))
    expect(updated.title).toBe('Critical Bug')
    expect(updated.imageLoc).toBe('/icons/critical-bug.svg')

    await db.delete(icons).where(eq(icons.id, 'icon-bug'))
    expect(await db.select().from(icons)).toHaveLength(0)
  })

  it('rejects duplicate primary key ids', async () => {
    await db.insert(icons).values({
      id: 'icon-dup',
      title: 'First',
      altText: 'First icon',
      imageLoc: '/icons/first.svg',
    })

    await expect(
      db.insert(icons).values({
        id: 'icon-dup',
        title: 'Duplicate',
        altText: 'Duplicate icon',
        imageLoc: '/icons/dup.svg',
      }),
    ).rejects.toThrow(/UNIQUE constraint failed: icons\.id/)
  })

  it('enforces NOT NULL constraints on title, altText, and imageLoc', async () => {
    await expect(
      db.insert(icons).values({
        title: null as unknown as string,
        altText: 'Alt',
        imageLoc: '/icons/test.svg',
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: icons\.title/)

    await expect(
      db.insert(icons).values({
        title: 'Title',
        altText: null as unknown as string,
        imageLoc: '/icons/test.svg',
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: icons\.alt_text/)

    await expect(
      db.insert(icons).values({
        title: 'Title',
        altText: 'Alt',
        imageLoc: null as unknown as string,
      }),
    ).rejects.toThrow(/NOT NULL constraint failed: icons\.image_loc/)
  })
})