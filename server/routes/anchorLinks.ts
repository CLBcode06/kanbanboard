import { Router } from 'express'
import { asc, eq } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { anchorLinks } from '../db/schema/index.ts'
import { requireSession } from '../middleware/requireSession.ts'
import { getProjectRole } from '../services/projectMembers.ts'
import { can, PROJECT_PERMISSIONS } from '../services/projectPermissions.ts'

export const anchorLinksRouter = Router()

// Anchor links belong to a project, so only authenticated users may read or edit them.
anchorLinksRouter.use(requireSession)

/**
 * GET /:projectId
 *
 * Fetches all anchor links that belong to a project, sorted by their
 * `position` in ascending order.
 *
 * @param req.params.projectId - ID of the project whose anchor links are returned.
 *
 * @returns 200 with an array of anchor links. The array is empty if the project has none.
 */
anchorLinksRouter.get('/:projectId', async (req, res) => {
  const { projectId } = req.params

  // Only users who are members of this specific project may read its anchor links.
  const role = getProjectRole(projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Project not found' })
  }

  const result = await db.query.anchorLinks.findMany({
    where: eq(anchorLinks.projectId, projectId),
    orderBy: [asc(anchorLinks.position)],
  })

  return res.json(result)
})

// Returns an error message if the PATCH body is invalid, or null if it's fine.
function validateAnchorLinkPatch(link: unknown, title: unknown): string | null {
  if (link === undefined && title === undefined) return 'link or title is required'
  if (link !== undefined && typeof link !== 'string') return 'link must be a string'
  if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
    return 'title must be a non-empty string'
  }
  return null
}

/**
 * PATCH /:anchorLinkId
 *
 * Partially updates an anchor link. Only the fields present in the request
 * body are changed, and both values are trimmed before they are saved.
 *
 * @param req.params.anchorLinkId - ID of the anchor link to update.
 * @param req.body.link - Optional new URL. Must be a string if provided.
 * @param req.body.title - Optional new title. Must be a non-empty string if provided.
 *
 * @returns 200 with the updated anchor link.
 * @returns 400 if neither `link` nor `title` is provided, or if either has an invalid value.
 * @returns 404 if no anchor link exists with the given ID.
 */
anchorLinksRouter.patch('/:anchorLinkId', async (req, res) => {
  const { anchorLinkId } = req.params
  const { link, title } = req.body

  const error = validateAnchorLinkPatch(link, title)
  if (error) {
    return res.status(400).json({ error })
  }

  // Find the anchor link so we can identify the project it belongs to.
  const existing = await db.query.anchorLinks.findFirst({
    where: eq(anchorLinks.id, anchorLinkId),
  })

  if (!existing) {
    return res.status(404).json({ error: 'Anchor link not found' })
  }

  // Only members of the specific project may access this anchor link.
  const role = getProjectRole(existing.projectId, req.userId)
  if (!role) {
    return res.status(404).json({ error: 'Anchor link not found' })
  }

  // The user's project role must also allow them to edit project settings.
  if (!can(role, PROJECT_PERMISSIONS.EDIT_PROJECT)) {
    return res.status(403).json({ error: 'You are not allowed to edit anchor links' })
  }

  const [updated] = await db
    .update(anchorLinks)
    .set({
      ...(link !== undefined && { link: link.trim() }),
      ...(title !== undefined && { title: title.trim() }),
    })
    .where(eq(anchorLinks.id, anchorLinkId))
    .returning()

  if (!updated) {
    return res.status(404).json({ error: 'Anchor link not found' })
  }

  return res.json(updated)
})
