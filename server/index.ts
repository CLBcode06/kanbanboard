import express, { type ErrorRequestHandler } from 'express'
import { apiRouter } from './routes/index.ts'
import { bootstrapAdmin } from './services/bootstrapAdmin.ts'

const app = express()
app.use(express.json())

app.use('/api', apiRouter)

// Unknown /api routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Catches any error thrown in a route
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Something went wrong' })
}
app.use(errorHandler)

const PORT = 3001

async function startServer() {
  try {
    await bootstrapAdmin()

    app.listen(PORT, () => {
      console.log(`API running on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('Failed to initialise admin account:', error)
    process.exit(1)
  }
}

// startServer handles its own errors, so the promise is deliberately not awaited.
void startServer()
