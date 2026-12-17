import fs from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { env } from './env.js'
import './db.js'
import { seedDatabase } from './seed.js'
import { csrfOriginCheck } from './security.js'
import { publicRouter } from './routes/public.js'
import { authRouter } from './routes/auth.js'
import { ordersRouter } from './routes/orders.js'
import { adminAuthRouter } from './routes/adminAuth.js'
import { adminRouter } from './routes/admin.js'

seedDatabase()

const app = express()
app.set('trust proxy', 1)

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        frameSrc: ["'self'"],
        objectSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
)

app.use(cookieParser())
app.use(express.json({ limit: '8mb' }))
app.use(csrfOriginCheck)

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Çok fazla istek gönderildi. Lütfen kısa süre bekleyin.' },
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 35,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Güvenlik nedeniyle çok fazla deneme algılandı. Lütfen biraz sonra tekrar deneyin.' },
})

app.use('/api', apiLimiter)
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)
app.use('/api/admin/auth/login', authLimiter)
app.use('/api/admin/setup', authLimiter)

const uploadsDir = path.resolve(process.cwd(), 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }))

app.use('/api', publicRouter)
app.use('/api/auth', authRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/admin', adminAuthRouter)
app.use('/api/admin', adminRouter)

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

// Production static frontend serving
const distDir = path.resolve(process.cwd(), 'dist')
if (env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1d' }))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      next()
      return
    }
    res.sendFile(path.join(distDir, 'index.html'))
  })
}

// Global safe error handler — never leak stack traces or SQL internals to client
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error('[Çiçekçiw Sunucu Hatası]', err)
    if (!res.headersSent) {
      res.status(500).json({
        error: 'İşlem sırasında beklenmeyen bir sorun oluştu. Lütfen tekrar deneyin.',
      })
    }
  }
)

app.listen(env.PORT, () => {
  console.info(`Çiçekçiw API sunucusu http://localhost:${env.PORT} adresinde çalışıyor (${env.NODE_ENV}).`)
})
