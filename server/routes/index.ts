import { Router } from 'express'
import { usersRouter } from './users.ts'
import { userSettingsRouter } from './userSettings.ts'
import { teamsRouter } from './teams.ts'
import { projectSettingsRouter } from './projectSettings.ts'
import { columnsRouter } from './columns.ts'
import { projectsRouter } from './projects.ts'
import { issuesRouter } from './issues.ts'
import { authRouter } from './auth.ts'
import { anchorLinksRouter } from './anchorLinks.ts'
import { typesRouter } from './types.ts'
import { projectHealthRouter } from './projectHealth.ts'

// One place that lists every resource. New router? Add a line here.
export const apiRouter = Router()

apiRouter.use('/users', usersRouter)
apiRouter.use('/user-settings', userSettingsRouter)
apiRouter.use('/project-settings', projectSettingsRouter)
apiRouter.use('/teams', teamsRouter)
apiRouter.use('/columns', columnsRouter)
apiRouter.use('/projects', projectsRouter)
apiRouter.use('/issues', issuesRouter)
apiRouter.use('/auth', authRouter)
apiRouter.use('/anchor-links', anchorLinksRouter)
apiRouter.use('/types', typesRouter)
apiRouter.use('/project-health', projectHealthRouter)
