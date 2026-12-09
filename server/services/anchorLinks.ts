import type { db } from '../db/index.ts'
import { anchorLinks } from '../db/schema/anchorLinks.ts'

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Anything we can run queries on: the normal db, or a transaction.
type DbOrTx = typeof db | Tx

// Every board starts with these anchor links, in this order.
export const DEFAULT_ANCHOR_LINKS = ['Presentation', 'Demo', 'Report', 'Documentation'] as const

/**
 * Creates the default anchor links for the specified project using the provided database connection or transaction.
 *
 * @param conn Database connection or transaction used to insert the default anchor links.
 * @param projectId Identifier of the project that the default anchor links will be associated with.
 * @return Insert query result containing the created anchor link records.
 */
export function createDefaultAnchorLinks(conn: DbOrTx, projectId: string) {
  return conn
    .insert(anchorLinks)
    .values(DEFAULT_ANCHOR_LINKS.map((title, position) => ({ title, position, projectId })))
    .returning()
}
