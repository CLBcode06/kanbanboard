import { Router, type Request} from 'express';
import {createTeam} from '../services/teams.ts'
import { addUserToTeam } from '../services/teamMembers.ts'

export const teamsRouter = Router();

function getActingUserId(req: Request): string | undefined {
    return req.header('x-user-id') ?? undefined
}

teamsRouter.post('/', async (req: Request, res, next) => {
    try {
        const actingUserId = getActingUserId(req)
        if (!actingUserId) {
            return res.status(401).json({ error: 'You must be logged in' })
        }

        const {title, description} = req.body;
        if (!title || !description) {
            return res.status(400).json({ error: 'title and description are required' })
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

        const {userId, role} = req.body;
        if (!userId || !role) {
            return res.status(400).json({ error: 'userId and role are required' })
        }

        await addUserToTeam(actingUserId, userId, role)
        res.status(201).json({message: 'User added to team'})
    } catch (e) {
        next(e)
    }
});

