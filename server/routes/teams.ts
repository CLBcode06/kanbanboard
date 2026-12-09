import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { ROLE, ROLE_VALUES } from '../db/schema/teamMembers.ts'
import {
  canManageTeam,
  createTeam,
  getMemberRole,
  getTeamsForUser,
  getTeamWithMembers,
  transferOwnership,
  updateTeam,
} from '../services/teams.ts'
import { addUserToTeam, findCandidateByEmail, removeTeamMember } from '../services/teamMembers.ts'
import { getSession } from '../utils/session.ts'
import { isSuperAdmin } from '../services/admin.ts'
import {getUserSetting} from "./util.js";

export const teamsRouter = Router()

const teamTitle = z.string().trim().min(1).max(100)
const teamDescription = z.string().trim().min(1).max(500)

const createTeamBody = z.object({
  title: teamTitle,
  description: teamDescription,
})

// Both fields optional, but an empty patch is rejected so a PATCH always changes something.
const updateTeamBody = z
  .object({
    title: teamTitle.optional(),
    description: teamDescription.optional(),
  })
  .refine((body) => body.title !== undefined || body.description !== undefined, {
    message: 'Provide a title or a description to update',
  })

const transferOwnerBody = z.object({
  userId: z.string().uuid(),
})

const teamIdParams = z.object({
  teamId: z.string().uuid(),
})

const addMemberParams = teamIdParams

const memberParams = z.object({
  teamId: z.string().uuid(),
  userId: z.string().uuid(),
})

const candidateQuery = z.object({
  email: z.string().trim().email().max(254),
})

const addMemberBody = z.object({
  userId: z.string().uuid(),
  role: z.enum(ROLE_VALUES).optional(),
})

function getActingUserId(req: Request): string | undefined {
  const header = req.header('authorization')
  if (!header?.startsWith('Bearer ')) return undefined

  const token = header.slice('Bearer '.length)
  return getSession(token)?.userId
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

teamsRouter.get('/', (req: Request, res, next) => {
  try {
    const actingUserId = getActingUserId(req)
    if (!actingUserId) {
      return res.status(401).json({ error: 'You must be logged in' })
    }

    res.json(getTeamsForUser(actingUserId))
  } catch (e) {
    next(e)
  }
})

teamsRouter.get('/:teamId', (req: Request, res, next) => {
  try {
    const actingUserId = getActingUserId(req)
    if (!actingUserId) {
      return res.status(401).json({ error: 'You must be logged in' })
    }

    const params = teamIdParams.safeParse(req.params)
    if (!params.success) {
      return sendValidationError(res, params.error)
    }

    const team = getTeamWithMembers(params.data.teamId)
    if (!team) {
      return res.status(404).json({ error: 'Team not found' })
    }

    if (!getMemberRole(team.id, actingUserId)) {
      return res.status(403).json({ error: 'You are not a member of this team' })
    }

    res.json(team)
  } catch (e) {
    next(e)
  }
})

teamsRouter.patch('/:teamId', (req: Request, res, next) => {
  try {
    const actingUserId = getActingUserId(req)
    if (!actingUserId) {
      return res.status(401).json({ error: 'You must be logged in' })
    }

    const params = teamIdParams.safeParse(req.params)
    if (!params.success) {
      return sendValidationError(res, params.error)
    }

    const body = updateTeamBody.safeParse(req.body)
    if (!body.success) {
      return sendValidationError(res, body.error)
    }

    if (!getTeamWithMembers(params.data.teamId)) {
      return res.status(404).json({ error: 'Team not found' })
    }

    if (!canManageTeam(getMemberRole(params.data.teamId, actingUserId))) {
      return res.status(403).json({ error: 'You are not allowed to edit this team' })
    }

    res.json(updateTeam(params.data.teamId, body.data))
  } catch (e) {
    next(e)
  }
})

teamsRouter.patch('/:teamId/owner', (req: Request, res, next) => {
  try {
    const actingUserId = getActingUserId(req)
    if (!actingUserId) {
      return res.status(401).json({ error: 'You must be logged in' })
    }

    const params = teamIdParams.safeParse(req.params)
    if (!params.success) {
      return sendValidationError(res, params.error)
    }
    const body = transferOwnerBody.safeParse(req.body)
    if (!body.success) {
      return sendValidationError(res, body.error)
    }
    const { teamId } = params.data

    const team = getTeamWithMembers(teamId)
    if (!team) {
      return res.status(404).json({ error: 'Team not found' })
    }

    if (team.ownerId !== actingUserId && !isSuperAdmin(actingUserId)) {
      return res.status(403).json({
        error: 'Only the owner or global admin can transfer ownership',
      })
    }

    const result = transferOwnership(teamId, body.data.userId)
    if (result === 'not_member') {
      return res.status(404).json({ error: 'That user is not a member of this team' })
    }
    if (result === 'already_owner') {
      return res.status(409).json({ error: 'You already own this team' })
    }

    res.json(getTeamWithMembers(teamId))
  } catch (e) {
    next(e)
  }
})

teamsRouter.post('/', (req: Request, res, next) => {
  try {
    const actingUserId = getActingUserId(req)
    if (!actingUserId) {
      return res.status(401).json({ error: 'You must be logged in' })
    }

    const body = createTeamBody.safeParse(req.body)
    if (!body.success) {
      return sendValidationError(res, body.error)
    }

    const team = createTeam(actingUserId, body.data)
    res.status(201).json(team)
  } catch (e) {
    next(e)
  }
})

teamsRouter.post('/:teamId/members', async (req: Request, res, next) => {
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

    if (await getUserSetting(body.data.userId, "canBeAddedToProjects")) {
      const member = await addUserToTeam(
          actingUserId,
          params.data.teamId,
          body.data.userId,
          body.data.role,
      )
      res.status(201).json(member)
    } else {
      res.json()
    }
  } catch (e) {
    next(e)
  }
})

teamsRouter.get('/:teamId/candidates', (req: Request, res, next) => {
  try {
    const actingUserId = getActingUserId(req)
    if (!actingUserId) {
      return res.status(401).json({ error: 'You must be logged in' })
    }

    const params = teamIdParams.safeParse(req.params)
    if (!params.success) {
      return sendValidationError(res, params.error)
    }
    const query = candidateQuery.safeParse(req.query)
    if (!query.success) {
      return sendValidationError(res, query.error)
    }
    const { teamId } = params.data

    if (!getTeamWithMembers(teamId)) {
      return res.status(404).json({ error: 'Team not found' })
    }

    if (!canManageTeam(getMemberRole(teamId, actingUserId))) {
      return res.status(403).json({ error: 'You are not allowed to add members to this team' })
    }

    const result = findCandidateByEmail(teamId, query.data.email)
    if (result.status === 'not_found') {
      return res.status(404).json({ error: 'No user with that email' })
    }
    if (result.status === 'already_member') {
      return res.status(409).json({ error: 'Already in this team' })
    }

    res.json(result.user)
  } catch (e) {
    next(e)
  }
})

teamsRouter.delete('/:teamId/members/:userId', (req: Request, res, next) => {
  try {
    const actingUserId = getActingUserId(req)
    if (!actingUserId) {
      return res.status(401).json({ error: 'You must be logged in' })
    }

    const params = memberParams.safeParse(req.params)
    if (!params.success) {
      return sendValidationError(res, params.error)
    }
    const { teamId, userId } = params.data

    if (!getTeamWithMembers(teamId)) {
      return res.status(404).json({ error: 'Team not found' })
    }

    if (getMemberRole(teamId, actingUserId) !== ROLE.ADMIN) {
      return res.status(403).json({ error: 'Only admins can remove members' })
    }

    const result = removeTeamMember(teamId, userId)
    if (result === 'not_member') {
      return res.status(404).json({ error: 'That user is not a member of this team' })
    }
    if (result === 'is_owner') {
      return res
        .status(409)
        .json({ error: 'Transfer ownership to another member before removing the owner' })
    }

    res.status(204).end()
  } catch (e) {
    next(e)
  }
})
