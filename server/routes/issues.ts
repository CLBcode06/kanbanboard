import { Router, type Request, type Response } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { issueBlockers, issues } from '../db/schema/index.ts'
import { requireSession } from '../middleware/requireSession.ts'
import { BlockerError, setBlockedBy, setBlocks } from '../services/issueBlockers.ts'

export const issuesRouter = Router()

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Board data is only available to authenticated users.
issuesRouter.use(requireSession)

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
issuesRouter.get('/:columnId', async (_req, res) => {
  const { columnId } = _req.params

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
  } = req.body

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof description !== 'string' ||
    typeof context !== 'string' ||
    typeof columnId !== 'string' ||
    !columnId ||
    typeof typeId !== 'string' ||
    !typeId
  ) {
    return res.status(400).json({
      error: 'name, description, context, columnId, and typeId are required',
    })
  }

  const links = parseLinkFields(req.body)
  if (!links) {
    return res.status(400).json({ error: INVALID_ID_LIST_ERROR })
  }
  const { blockedByIds, blocksIds } = links

  let nextPosition = position
  if (nextPosition === undefined) {
    const existing = await db.query.issues.findMany({
      where: eq(issues.columnId, columnId),
    })
    nextPosition = existing.length
  }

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

  const links = parseLinkFields(req.body)
  if (!links) {
    return res.status(400).json({ error: INVALID_ID_LIST_ERROR })
  }
  const { blockedByIds, blocksIds } = links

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
  await db.delete(issues).where(eq(issues.id, issueId))
  res.status(204).send()
})
