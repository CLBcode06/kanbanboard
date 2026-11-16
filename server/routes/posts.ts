
import { Router } from 'express'

import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.ts'

export const postsRouter = Router()

// ========================================
// POST /api/posts
// ========================================

// Disabled until authentication can verify the post author.
postsRouter.post('/', requireTrustedOrigin, (_req, res) => {
  return res.status(403).json({
    error: 'Post creation is unavailable until authentication is implemented',
  })
})

// ========================================
// PATCH /api/posts/:id
// ========================================

// Disabled until authentication and post ownership checks exist.
postsRouter.patch('/:id', requireTrustedOrigin, (_req, res) => {
  return res.status(403).json({
    error: 'Post updates are unavailable until authentication is implemented',
  })
})

// ========================================
// DELETE /api/posts/:id
// ========================================

// Disabled until authentication and post ownership checks exist.
postsRouter.delete('/:id', requireTrustedOrigin, (_req, res) => {
  return res.status(403).json({
    error: 'Post deletion is unavailable until authentication is implemented',
  })
})
