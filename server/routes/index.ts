import { Router } from 'express'
import { postsRouter } from './posts.ts'
import { usersRouter } from './users.ts'

// One place that lists every resource. New router? Add a line here.
export const apiRouter = Router()

apiRouter.use('/users', usersRouter)
apiRouter.use('/posts', postsRouter)
