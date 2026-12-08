
import { Router } from 'express'
import { z } from 'zod'
import { requireSession } from '../middleware/requireSession.ts'
import { getProjectRole } from '../services/projectMembers.ts'
import {
    can,
    PROJECT_PERMISSIONS,
} from '../services/projectPermissions.ts'
import { calculateProjectHealth } from '../services/projectHealth.ts'

export const projectHealthRouter = Router()

// Every Project Health request requires an authenticated session.
projectHealthRouter.use(requireSession)

const projectIdParams = z.object({
    projectId: z.string().uuid(),
})

// Get the calculated health of a project.
projectHealthRouter.get('/:projectId', async (req, res) => {
    const userId = req.userId

    if (!userId) {
        return res.status(401).json({ error: 'Authentication required' })
    }

    const params = projectIdParams.safeParse(req.params)

    if (!params.success) {
        return res.status(400).json({ error: 'Invalid project ID' })
    }

    const { projectId } = params.data

    // Check the user's membership and project viewing permission.
    const role = getProjectRole(projectId, userId)

    if (!role) {
        return res.status(404).json({ error: 'Project not found' })
    }

    if (!can(role, PROJECT_PERMISSIONS.VIEW_PROJECT)) {
        return res.status(403).json({
            error: 'You are not allowed to view this project',
        })
    }

    const health = await calculateProjectHealth(projectId)

    if (!health) {
        return res.status(404).json({ error: 'Project not found' })
    }

    return res.json(health)
})
