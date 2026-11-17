import { Router } from 'express'
import { postsRouter } from './posts.ts'
import { usersRouter } from './users.ts'
import { userSettingsRouter } from "./userSettings.ts";
import { teamsRouter } from './teams.ts'
import {projectSettingsRouter} from "./projectSettings";

// One place that lists every resource. New router? Add a line here.
export const apiRouter = Router()

apiRouter.use('/users', usersRouter)
apiRouter.use('/posts', postsRouter)
apiRouter.use('/user-settings', userSettingsRouter)
apiRouter.use('/project-settings', projectSettingsRouter)
apiRouter.use('/teams', teamsRouter)
