import { Router, type Request, type Response } from 'express'
import { asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.ts'
import { columns } from '../db/schema/columns.ts'
import { issues } from '../db/schema/issues.ts'
import { types } from '../db/schema/types.ts'
import { issueBlockers, issues } from '../db/schema/index.ts'
import { requireSession } from '../middleware/requireSession.ts'
import { getProjectRole } from '../services/projectMembers.ts'
import { can, PROJECT_PERMISSIONS } from '../services/projectPermissions.ts'
import type { Role } from '../db/schema/teamMembers.ts'
import { BlockerError, setBlockedBy, setBlocks } from '../services/issueBlockers.ts'

export const issuesRouter = Router()

// Board data is only available to authenticated users; every route below also
// verifies the acting user's project membership and role.
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Board data is only available to authenticated users.
issuesRouter.use(requireSession)

/** The column an issue lives in, or undefined. */
async function getColumn(columnId: string) {
  return db.query.columns.findFirst({ where: eq(columns.id, columnId) })
}

/** The issue (with its column) or undefined. */
async function getIssue(issueId: string) {
  return db.query.issues.findFirst({
    where: eq(issues.id, issueId),
    with: { column: true },
  })
}

/**
 * The acting user's role in the project the column belongs to. Returns the
 * role or undefined (column missing, or user has no project access).
 */
async function columnRole(columnId: string, actorId: string | undefined): Promise<Role | undefined> {
  if (!actorId) return undefined
  const column = await getColumn(columnId)
  if (!column) return undefined
  return getProjectRole(column.projectId, actorId)
}

const createIssueBody = z.object({
  name: z.string().trim().min(1),
  description: z.string(),
  context: z.string(),
  columnId: z.string().min(1),
  typeId: z.string().min(1),
  position: z.number().optional(),
  dueDate: z.string().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  importanceWeight: z.enum(['low', 'medium', 'high', 'critical']).optional(),
})

const issuePatchBody = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().optional(),
  context: z.string().optional(),
  columnId: z.string().min(1).optional(),
  typeId: z.string().min(1).optional(),
  position: z.number().optional(),
  dueDate: z.string().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  importanceWeight: z.enum(['low', 'medium', 'high', 'critical']).optional(),
})

type IssuePatch = z.infer<typeof issuePatchBody>
type CreateIssueBody = z.infer<typeof createIssueBody>

/**
 * Validates a create request's targets: the destination column must exist,
 * the issue type must belong to that column's project, and assignees must be
 * project members. Returns an HTTP error to send, or undefined when valid.
 */
async function validateCreateTargets(
  body: CreateIssueBody,
): Promise<{ status: number; error: string } | undefined> {
  const column = await getColumn(body.columnId)
  if (!column) {
    return { status: 404, error: 'Column not found' }
  }

  const typeRow = await db.query.types.findFirst({ where: eq(types.id, body.typeId) })
  if (!typeRow || typeRow.projectId !== column.projectId) {
    return { status: 400, error: 'Issue type must belong to this project' }
  }

  if (body.assigneeId !== undefined && body.assigneeId !== null) {
    if (!getProjectRole(column.projectId, body.assigneeId)) {
      return { status: 400, error: 'Issues can only be assigned to project members' }
    }
  }

  return undefined
}

// The ONLY fields a Developer may change when moving an issue. Anything else
// in the request body is rejected, so a Developer cannot smuggle edits (title,
// description, priority, assignee, ...) through the movement endpoint.
const DEVELOPER_MOVE_FIELDS = new Set<string>(['columnId', 'position'])

/** Verify an issue patch against the acting user's project role. */
function checkPatchPermissions(
  role: Role,
  body: IssuePatch,
): { allowed: boolean; error?: string } {
  const fieldNames = Object.keys(body)

  if (role === 'developer') {
    const illegal = fieldNames.filter((field) => !DEVELOPER_MOVE_FIELDS.has(field))
    if (illegal.length > 0) {
      return {
        allowed: false,
        error: 'Developers can only move issues between columns; other changes are not allowed',
      }
    }
    return { allowed: true }
  }

  // Moving (only columnId/position) is allowed for every role.
  const isMovementOnly = fieldNames.every((field) => field === 'columnId' || field === 'position')
  if (isMovementOnly) return { allowed: true }

  if ('assigneeId' in body && !can(role, PROJECT_PERMISSIONS.ASSIGN_ISSUES)) {
    return { allowed: false, error: 'You are not allowed to assign issues' }
  }
  if (!can(role, PROJECT_PERMISSIONS.EDIT_ISSUES)) {
    return { allowed: false, error: 'You are not allowed to edit issues' }
  }
  return { allowed: true }
}

/**
 * Validates a patch's cross-resource targets: a moved issue must stay inside
 * its own project, assignees must be project members, and any issue type must
 * belong to the same project. Returns an error message, or undefined when the
 * targets are valid.
 */
async function validatePatchTargets(
  projectId: string,
  currentColumnId: string,
  body: IssuePatch,
): Promise<string | undefined> {
  if (body.columnId !== undefined && body.columnId !== currentColumnId) {
    const destination = await getColumn(body.columnId)
    if (!destination || destination.projectId !== projectId) {
      return 'Issues can only be moved within their own project'
    }
  }

  if (body.assigneeId !== undefined && body.assigneeId !== null) {
    if (!getProjectRole(projectId, body.assigneeId)) {
      return 'Issues can only be assigned to project members'
    }
  }

  if (body.typeId !== undefined) {
    const typeRow = await db.query.types.findFirst({ where: eq(types.id, body.typeId) })
    if (!typeRow || typeRow.projectId !== projectId) {
      return 'Issue type must belong to this project'
    }
  }

  return undefined
}

/** Builds the drizzle update from a validated patch. */
function applyIssueUpdate(issueId: string, body: IssuePatch) {
  return db
    .update(issues)
    .set({
      ...(body.name !== undefined && { name: body.name.trim() }),
      ...(body.description !== undefined && { description: body.description.trim() }),
      ...(body.context !== undefined && { context: body.context.trim() }),
      ...(body.columnId !== undefined && { columnId: body.columnId }),
      ...(body.typeId !== undefined && { typeId: body.typeId }),
      ...(body.position !== undefined && { position: body.position }),
      ...(body.dueDate !== undefined && {
        dueDate: body.dueDate ? new Date(body.dueDate).toISOString() : null,
      }),
      ...(body.assigneeId !== undefined && { assigneeId: body.assigneeId }),
      ...(body.importanceWeight !== undefined && { importanceWeight: body.importanceWeight }),
    })
    .where(eq(issues.id, issueId))
    .returning()
}

/** undefined = not sent (leave links alone), string[] = the new list, null = invalid input. */
function parseIdList(value: unknown): string[] | undefined | null {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string' && v)) return null
  return value
}

/** Reads both link lists from a request body, or null if either is invalid. */
function parseLinkFields(body: Request['body']) {
  const blockedByIds = parseIdList(body.blockedByIds)
  const blocksIds = parseIdList(body.blocksIds)
  if (blockedByIds === null || blocksIds === null) return null
  return { blockedByIds, blocksIds }
}

/** Only the issue fields that were actually sent in a PATCH body. */
function buildIssueChanges(body: Request['body']) {
  const {
    name,
    description,
    context,
    columnId,
    typeId,
    position,
    dueDate,
    assigneeId,
    importanceWeight,
  } = body

  return {
    ...(name !== undefined && { name: name.trim() }),
    ...(description !== undefined && { description: description.trim() }),
    ...(context !== undefined && { context: context.trim() }),
    ...(columnId !== undefined && { columnId }),
    ...(typeId !== undefined && { typeId }),
    ...(position !== undefined && { position }),
    ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate).toISOString() : null }),
    ...(assigneeId !== undefined && { assigneeId }),
    ...(importanceWeight !== undefined && { importanceWeight }),
  }
}

/** The IDs on each side of an issue's blocker links. */
function getLinkIds(conn: typeof db | Tx, issueId: string) {
  const blockedByIds = conn
    .select({ id: issueBlockers.blockerId })
    .from(issueBlockers)
    .where(eq(issueBlockers.blockedId, issueId))
    .all()
    .map((row) => row.id)

  const blocksIds = conn
    .select({ id: issueBlockers.blockedId })
    .from(issueBlockers)
    .where(eq(issueBlockers.blockerId, issueId))
    .all()
    .map((row) => row.id)

  return { blockedByIds, blocksIds }
}

/** Turns a BlockerError into a 400. Anything else is rethrown. */
function handleBlockerError(err: unknown, res: Response) {
  if (err instanceof BlockerError) {
    return res.status(400).json({ error: err.message })
  }
  throw err
}

const INVALID_ID_LIST_ERROR = 'blockedByIds and blocksIds must be arrays of issue IDs'

//getting all issues for a column in order
issuesRouter.get('/:columnId', async (req, res) => {
  const { columnId } = req.params

  const role = await columnRole(columnId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Column not found' })
  }

  const result = await db.query.issues.findMany({
    where: eq(issues.columnId, columnId),
    orderBy: [asc(issues.position)],
    // Include the assignee's public profile so the board can search by
    // assignee name without a separate users request. Null for unassigned.
    with: {
      assignee: {
        columns: { password: false },
      },
      blockedBy: { columns: { blockerId: true } },
      blocks: { columns: { blockedId: true } },
    },
  })

  // Flatten the link rows into plain ID lists, matching the POST/PATCH fields.
  res.json(
    result.map(({ blockedBy, blocks, ...issue }) => ({
      ...issue,
      blockedByIds: blockedBy.map((link) => link.blockerId),
      blocksIds: blocks.map((link) => link.blockedId),
    })),
  )
})

issuesRouter.post('/', async (req, res) => {
  const parsed = createIssueBody.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      error: 'name, description, context, columnId, and typeId are required',
    })
  }
  const body = parsed.data

  const role = await columnRole(body.columnId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Column not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.CREATE_ISSUES)) {
    return res.status(403).json({ error: 'You are not allowed to create issues' })
  }

  const links = parseLinkFields(req.body)
  if (!links) {
    return res.status(400).json({ error: INVALID_ID_LIST_ERROR })
  }
  const { blockedByIds, blocksIds } = links

  let nextPosition = position
  const targetError = await validateCreateTargets(body)
  if (targetError) {
    return res.status(targetError.status).json({ error: targetError.error })
  }

  let nextPosition = body.position
  if (nextPosition === undefined) {
    const existing = await db.query.issues.findMany({
      where: eq(issues.columnId, body.columnId),
    })
    nextPosition = existing.length
  }

  const [result] = await db
    .insert(issues)
    .values({
      name: body.name.trim(),
      description: body.description.trim(),
      context: body.context.trim(),
      columnId: body.columnId,
      typeId: body.typeId,
      position: nextPosition,
      createdAt: new Date().toISOString(),
      dueDate: body.dueDate ? new Date(body.dueDate).toISOString() : null,
      ...(body.assigneeId !== undefined && { assigneeId: body.assigneeId }),
      ...(body.importanceWeight !== undefined && { importanceWeight: body.importanceWeight }),
    })
    .returning()
  // The issue and its links are saved together: if any link is invalid,
  // the issue is not created either.
  try {
    const result = db.transaction((tx) => {
      const created = tx
        .insert(issues)
        .values({
          name: name.trim(),
          description: description.trim(),
          context: context.trim(),
          columnId,
          typeId,
          position: nextPosition,
          createdAt: new Date().toISOString(),
          dueDate: dueDate ? new Date(dueDate).toISOString() : null,
          ...(assigneeId !== undefined && { assigneeId }),
          ...(importanceWeight !== undefined && { importanceWeight }),
        })
        .returning()
        .get()

      if (blockedByIds) setBlockedBy(tx, created.id, blockedByIds)
      if (blocksIds) setBlocks(tx, created.id, blocksIds)

      return { ...created, ...getLinkIds(tx, created.id) }
    })

    res.status(201).json(result)
  } catch (err) {
    handleBlockerError(err, res)
  }
})

issuesRouter.patch('/:issueId', (req, res) => {
  const { issueId } = req.params

  const parsed = issuePatchBody.safeParse(req.body ?? {})
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request' })
  }
  const body = parsed.data

  const links = parseLinkFields(req.body)
  if (!links) {
    return res.status(400).json({ error: INVALID_ID_LIST_ERROR })
  }
  const { blockedByIds, blocksIds } = links

  const issue = await getIssue(issueId)
  if (!issue) {
    return res.status(404).json({ error: 'Issue not found' })
  }

  // The project the issue belongs to, via its column.
  const column = await getColumn(issue.columnId)
  if (!column) {
    return res.status(404).json({ error: 'Issue not found' })
  }
  const role = getProjectRole(column.projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Issue not found' })
  }

  const permissionCheck = checkPatchPermissions(role, body)
  if (!permissionCheck.allowed) {
    return res.status(403).json({ error: permissionCheck.error ?? 'Not allowed' })
  }

  const targetError = await validatePatchTargets(column.projectId, issue.columnId, body)
  if (targetError) {
    return res.status(400).json({ error: targetError })
  }

  const [updated] = await applyIssueUpdate(issueId, body)
  const changes = buildIssueChanges(req.body)

  try {
    const result = db.transaction((tx) => {
      // Only run an UPDATE if issue fields were sent; Drizzle throws on an empty .set().
      // Otherwise just load the issue so a missing ID still gives a 404.
      const issue =
        Object.keys(changes).length > 0
          ? tx.update(issues).set(changes).where(eq(issues.id, issueId)).returning().get()
          : tx.select().from(issues).where(eq(issues.id, issueId)).get()

      if (!issue) return undefined

      if (blockedByIds) setBlockedBy(tx, issueId, blockedByIds)
      if (blocksIds) setBlocks(tx, issueId, blocksIds)

      return { ...issue, ...getLinkIds(tx, issueId) }
    })

    if (!result) {
      return res.status(404).json({ error: 'Issue not found' })
    }

    res.json(result)
  } catch (err) {
    handleBlockerError(err, res)
  }
})

// Blocker links are removed automatically by ON DELETE CASCADE.
issuesRouter.delete('/:issueId', async (req, res) => {
  const { issueId } = req.params

  const issue = await getIssue(issueId)
  if (!issue) {
    return res.status(404).json({ error: 'Issue not found' })
  }

  const column = await getColumn(issue.columnId)
  if (!column) {
    return res.status(404).json({ error: 'Issue not found' })
  }
  const role = getProjectRole(column.projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Issue not found' })
  }
  if (!can(role, PROJECT_PERMISSIONS.DELETE_ISSUES)) {
    return res.status(403).json({ error: 'You are not allowed to delete issues' })
  }

  await db.delete(issues).where(eq(issues.id, issueId))
  res.status(204).send()
})
