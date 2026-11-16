
import express, { type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { apiRouter } from './routes/index.ts'

const app = express()

// ========================================
// SECURITY MIDDLEWARE
// ========================================

// Add security-related HTTP headers.
app.use(helmet())

// Limit JSON request bodies to 10 KB.
app.use(express.json({ limit: '10kb' }))

// ========================================
// SIGNUP RATE LIMITING
// ========================================

// Allow a maximum of 5 signup requests per IP
// within a 15-minute window.
const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many signup attempts. Please try again later.',
  },
})

// Apply rate limiting only to POST requests
// made to the signup endpoint.
app.use('/api/users', (req, res, next) => {
  if (req.method === 'POST') {
    return signupLimiter(req, res, next)
  }

  next()
})

// ========================================
// FRONTEND PATH CONFIGURATION
// ========================================

// Resolve the frontend build directory.
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const distPath = path.resolve(__dirname, '../dist')

// ========================================
// API ROUTES
// ========================================

// Register API routes.
app.use('/api', apiRouter)

// Unknown API routes should return JSON 404 responses.
app.use('/api', (_req, res) => {
  res.status(404).json({
    error: 'Not found',
  })
})

// ========================================
// FRONTEND SERVING
// ========================================

// Serve the built Vue application.
app.use(express.static(distPath))

// Frontend fallback: serve index.html for Vue application routes.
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

// ========================================
// GLOBAL ERROR HANDLING
// ========================================

const errorHandler: ErrorRequestHandler = (
    err,
    _req,
    res,
    _next,
) => {
  // Handle malformed JSON request bodies.
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON request body',
    })
  }

  // Handle request bodies exceeding the 10 KB limit.
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Request body is too large',
    })
  }

  // Log unexpected server errors.
  console.error(err)

  return res.status(500).json({
    error: 'Something went wrong',
  })
}

app.use(errorHandler)

// ========================================
// START SERVER
// ========================================

const PORT = Number(process.env.PORT) || 3001

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
