import { db } from '../db/index.ts'
import { anchorLinks } from '../db/schema/anchorLinks.ts'

// The type of `tx`, the object you get inside db.transaction((tx) => ...).
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Anything we can run queries on: the normal db, or a transaction.
type DbOrTx = typeof db | Tx

// Every board starts with these anchor links, in this order.
export const DEFAULT_ANCHOR_LINKS = ['Presentation', 'Demo', 'Report', 'Documentation'] as const

// Pass the transaction from the caller so the links are created (or rolled back)
// together with the project. Links start empty; users fill in the URL later.
export function createDefaultAnchorLinks(conn: DbOrTx, projectId: string) {
  return conn
    .insert(anchorLinks)
    .values(DEFAULT_ANCHOR_LINKS.map((title, position) => ({ title, position, projectId })))
    .returning()
}
