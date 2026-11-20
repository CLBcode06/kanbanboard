import { describe, it, expect, beforeEach } from 'vitest'
import express from 'express'
import request from 'supertest'
import { db } from '../db/index.ts'
import { users, projects, columns, types, issues } from '../db/schema/index.ts'
import { issuesRouter } from './issues.ts'

const app = express()
app.use(express.json())
app.use('/api/issues', issuesRouter)

describe('Issues API (/api/issues)', () => {
  let columnId: string
  let otherColumnId: string
  let typeId: string

  beforeEach(async () => {
    await db.delete(issues)
    await db.delete(columns)
    await db.delete(projects)
    await db.delete(types)
    await db.delete(users)

    const [user] = await db
      .insert(users)
      .values({ email: 'test@example.com', name: 'Test User', passwordHash: 'hash' })
      .returning()

    const [project] = await db
      .insert(projects)
      .values({ name: 'Test Project', ownerId: user.id })
      .returning()

    const [col1, col2] = await db
      .insert(columns)
      .values([
        { name: 'To Do', projectId: project.id, position: 0 },
        { name: 'Done', projectId: project.id, position: 1 },
      ])
      .returning()

    const [issueType] = await db
      .insert(types)
      .values({ title: 'Feature', projectId: project.id, colourHex: 0, iconId: 'icon-feature' })
      .returning()

    columnId = col1.id
    otherColumnId = col2.id
    typeId = issueType.id
  })

  describe('GET /api/issues/:columnId', () => {
    it('returns issues for the specified column ordered by position', async () => {
      await db.insert(issues).values([
        { name: 'Second', description: 'd', context: 'c', columnId, typeId, position: 2, createdAt: new Date().toISOString() },
        { name: 'First', description: 'd', context: 'c', columnId, typeId, position: 1, createdAt: new Date().toISOString() },
        { name: 'Other Col', description: 'd', context: 'c', columnId: otherColumnId, typeId, position: 0, createdAt: new Date().toISOString() },
      ])

      const res = await request(app).get(`/api/issues/${columnId}`)

      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(2)
      expect(res.body.map((i: { name: string }) => i.name)).toEqual(['First', 'Second'])
    })
  })

  describe('POST /api/issues', () => {
    it('creates a trimmed issue and auto-increments position', async () => {
      const first = await request(app).post('/api/issues').send({
        name: '  Build board  ',
        description: '  Add cards  ',
        context: '  Frontend  ',
        columnId,
        typeId,
      })

      expect(first.status).toBe(201)
      expect(first.body).toMatchObject({
        name: 'Build board',
        description: 'Add cards',
        context: 'Frontend',
        columnId,
        typeId,
        position: 0,
      })

      const second = await request(app).post('/api/issues').send({
        name: 'Write tests',
        description: 'Vitest routes',
        context: 'Backend',
        columnId,
        typeId,
        dueDate: '2026-12-01',
        importanceWeight: 3,
      })

      expect(second.status).toBe(201)
      expect(second.body.position).toBe(1)
      expect(second.body.importanceWeight).toBe(3)
      expect(second.body.dueDate).toBe(new Date('2026-12-01').toISOString())
    })

    it('returns 400 when required fields are missing or invalid', async () => {
      const res = await request(app).post('/api/issues').send({
        name: '   ',
        description: 'Desc',
        context: 'Ctx',
        columnId,
        typeId,
      })

      expect(res.status).toBe(400)
      expect(res.body.error).toBeDefined()
    })
  })

  describe('PATCH /api/issues/:issueId', () => {
    it('updates partial fields and moves an issue between columns', async () => {
      const [created] = await db
        .insert(issues)
        .values({
          name: 'Original',
          description: 'Desc',
          context: 'Ctx',
          columnId,
          typeId,
          position: 0,
          createdAt: new Date().toISOString(),
        })
        .returning()

      const res = await request(app)
        .patch(`/api/issues/${created.id}`)
        .send({
          name: '  Updated  ',
          columnId: otherColumnId,
          position: 0.5,
          dueDate: null,
        })

      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({
        id: created.id,
        name: 'Updated',
        description: 'Desc',
        columnId: otherColumnId,
        position: 0.5,
        dueDate: null,
      })
    })

    it('returns 404 when updating a non-existent issue', async () => {
      const res = await request(app)
        .patch('/api/issues/non-existent-id')
        .send({ name: 'New Name' })

      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'Issue not found' })
    })
  })

  describe('DELETE /api/issues/:issueId', () => {
    it('deletes an issue and returns 204', async () => {
      const [created] = await db
        .insert(issues)
        .values({
          name: 'To Delete',
          description: 'Desc',
          context: 'Ctx',
          columnId,
          typeId,
          position: 0,
          createdAt: new Date().toISOString(),
        })
        .returning()

      const deleteRes = await request(app).delete(`/api/issues/${created.id}`)
      expect(deleteRes.status).toBe(204)

      const listRes = await request(app).get(`/api/issues/${columnId}`)
      expect(listRes.body).toHaveLength(0)
    })
  })
})