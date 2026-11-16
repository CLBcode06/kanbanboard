import { Router } from 'express'
import { postsRouter } from './posts.ts'
import { usersRouter } from './users.ts'
import { columnsRouter } from './columns.ts'
import { projectsRouter } from './projects.ts'

// One place that lists every resource. New router? Add a line here.
export const apiRouter = Router()

apiRouter.use('/users', usersRouter)
apiRouter.use('/posts', postsRouter)
apiRouter.use('/columns', columnsRouter)
apiRouter.use('/projects', projectsRouter)
