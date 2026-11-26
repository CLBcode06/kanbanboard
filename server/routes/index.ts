import { Router } from 'express'
import { postsRouter } from './posts.ts'
import { usersRouter } from './users.ts'
import { userSettingsRouter } from './userSettings.ts'
import { teamsRouter } from './teams.ts'
import { projectSettingsRouter } from './projectSettings'
import { columnsRouter } from './columns.ts'
import { projectsRouter } from './projects.ts'
import { issuesRouter } from './issues.ts'
import { devAuthRouter, isDevUserEnabled } from './devAuth.ts'

// One place that lists every resource. New router? Add a line here.
export const apiRouter = Router()

apiRouter.use('/users', usersRouter)
apiRouter.use('/posts', postsRouter)
apiRouter.use('/user-settings', userSettingsRouter)
apiRouter.use('/project-settings', projectSettingsRouter)
apiRouter.use('/teams', teamsRouter)
apiRouter.use('/columns', columnsRouter)
apiRouter.use('/projects', projectsRouter)
apiRouter.use('/issues', issuesRouter)

// Temporary development-only user adapter (CM6311 Issue #9). Mounted only
// when the operator explicitly opts in on a local, non-production server;
// every route inside re-checks the same conditions itself. Remove together
// with server/routes/devAuth.ts once the real session system lands.
if (isDevUserEnabled()) {
  apiRouter.use('/dev-auth', devAuthRouter)
}
