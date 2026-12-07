import { eq, inArray } from 'drizzle-orm'
import type { db } from '../db/index.ts'
import { columns, issueBlockers, issues } from '../db/schema/index.ts'

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Thrown for any invalid blocker request. The route turns it into a 400.
export class BlockerError extends Error {}

/** The project an issue belongs to (issue → column → project), or undefined if the issue doesn't exist. */
function getProjectId(tx: Tx, issueId: string): string | undefined {
  return tx
    .select({ projectId: columns.projectId })
    .from(issues)
    .innerJoin(columns, eq(columns.id, issues.columnId))
    .where(eq(issues.id, issueId))
    .get()?.projectId
}

/** Every linked ID must exist, must not be the issue itself, and must be in the same project. */
function validateLinkedIds(tx: Tx, issueId: string, linkedIds: string[]) {
  if (linkedIds.includes(issueId)) {
    throw new BlockerError('An issue cannot block itself')
  }
  if (linkedIds.length === 0) return

  const projectId = getProjectId(tx, issueId)
  const found = tx
    .select({ id: issues.id, projectId: columns.projectId })
    .from(issues)
    .innerJoin(columns, eq(columns.id, issues.columnId))
    .where(inArray(issues.id, linkedIds))
    .all()

  if (found.length !== linkedIds.length) {
    throw new BlockerError('One or more linked issues do not exist')
  }
  if (found.some((row) => row.projectId !== projectId)) {
    throw new BlockerError('Linked issues must be in the same project')
  }
}

/**
 * Would saving "blockerId blocks blockedId" create a loop?
 *
 * It would if blockedId already blocks blockerId, either directly or through a
 * chain. So start at blockedId, follow every "blocks" link outward, and see
 * whether the walk ever reaches blockerId.
 */
function wouldCreateLoop(tx: Tx, blockerId: string, blockedId: string): boolean {
  const visited = new Set<string>()
  const toVisit = [blockedId]

  while (toVisit.length > 0) {
    const current = toVisit.pop()!
    if (current === blockerId) return true
    if (visited.has(current)) continue
    visited.add(current)

    const next = tx
      .select({ id: issueBlockers.blockedId })
      .from(issueBlockers)
      .where(eq(issueBlockers.blockerId, current))
      .all()
    for (const row of next) toVisit.push(row.id)
  }
  return false
}

function addLink(tx: Tx, blockerId: string, blockedId: string) {
  if (wouldCreateLoop(tx, blockerId, blockedId)) {
    throw new BlockerError('This link would create a blocking loop')
  }
  tx.insert(issueBlockers).values({ blockerId, blockedId }).run()
}

/** Replace everything that blocks `issueId` with `blockerIds`. Must run inside a transaction. */
export function setBlockedBy(tx: Tx, issueId: string, blockerIds: string[]) {
  const ids = [...new Set(blockerIds)]
  validateLinkedIds(tx, issueId, ids)
  tx.delete(issueBlockers).where(eq(issueBlockers.blockedId, issueId)).run()
  for (const blockerId of ids) addLink(tx, blockerId, issueId)
}

/** Replace everything that `issueId` blocks with `blockedIds`. Must run inside a transaction. */
export function setBlocks(tx: Tx, issueId: string, blockedIds: string[]) {
  const ids = [...new Set(blockedIds)]
  validateLinkedIds(tx, issueId, ids)
  tx.delete(issueBlockers).where(eq(issueBlockers.blockerId, issueId)).run()
  for (const blockedId of ids) addLink(tx, issueId, blockedId)
}
