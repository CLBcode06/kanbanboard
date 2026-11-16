import { Router, type Request, type Response} from 'express';
import { z } from 'zod';
import { ROLE_VALUES } from '../db/schema/teamMembers.ts'
import {createTeam} from '../services/teams.ts'
import { addUserToTeam } from '../services/teamMembers.ts'

export const teamsRouter = Router();

const createTeamBody = z.object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(500),
})

const addMemberParams = z.object({
    teamId: z.string().uuid(),
})

const addMemberBody = z.object({
    userId: z.string().uuid(),
    role: z.enum( ROLE_VALUES ).optional(),
})

function getActingUserId(req: Request): string | undefined {
    return req.header('x-user-id') ?? undefined
}

function sendValidationError(res: Response, error: z.ZodError) {
    res.status(400).json({
        error: 'Invalid request',
        details: error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
        })),
    })
}

teamsRouter.post('/', async (req: Request, res, next) => {
    try {
        const actingUserId = getActingUserId(req)
        if (!actingUserId) {
            return res.status(401).json({ error: 'You must be logged in' })
        }

        const {title, description} = req.body;

        const body = createTeamBody.safeParse(req.body)
        if (!body.success) {
            return sendValidationError(res, body.error)
        }

        const team = await createTeam(actingUserId, {title, description})
        res.status(201).json(team)
    } catch (e) {
        next(e)
    }
});

teamsRouter.post('/:teamId/members', async (req: Request, res, next)=> {
    try {
        const actingUserId = getActingUserId(req)
        if (!actingUserId) {
            return res.status(401).json({ error: 'You must be logged in' })
        }

        const params = addMemberParams.safeParse(req.params)
        if (!params.success) {
            return sendValidationError(res, params.error)
        }

        const body = addMemberBody.safeParse(req.body)
        if (!body.success) {
            return sendValidationError(res, body.error)
        }

        const member = await addUserToTeam(
            actingUserId,
            params.data.teamId,
            body.data.userId,
            body.data.role
        );
        res.status(201).json(member)
    } catch (e) {
        next(e)
    }
});

