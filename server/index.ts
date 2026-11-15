
import express, { type ErrorRequestHandler } from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { apiRouter } from './routes/index.ts'

const app = express()

// Middleware
app.use(express.json())

// Resolve the frontend build directory
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const distPath = path.resolve(__dirname, '../dist')

// API routes
app.use('/api', apiRouter)

// Unknown API routes should return JSON 404 responses
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Serve the built Vue application
app.use(express.static(distPath))

// Frontend fallback: serve index.html for Vue application routes
app.use((req, res, next) => {
  if (req.method !== 'GET') {
    return next()
  }

  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      next(err)
    }
  })
})

// Global error handler
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err)

  res.status(500).json({
    error: 'Something went wrong',
  })
}

app.use(errorHandler)

// Start server
const PORT = Number(process.env.PORT) || 3001

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
