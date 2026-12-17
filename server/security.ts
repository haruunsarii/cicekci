import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { NextFunction, Request, Response } from 'express'
import { db } from './db.js'
import { env } from './env.js'

export const CUSTOMER_COOKIE = 'cw_customer_session'
export const ADMIN_COOKIE = 'cw_admin_session'

const SESSION_TTL_DAYS = 14
const LOCKOUT_MAX_ATTEMPTS = 5
const LOCKOUT_MINUTES = 15

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, keyHex] = parts
  try {
    const keyBuf = Buffer.from(keyHex, 'hex')
    const derived = crypto.scryptSync(password, salt, 64)
    if (keyBuf.length !== derived.length) return false
    return crypto.timingSafeEqual(keyBuf, derived)
  } catch {
    return false
  }
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}

export function createSignedToken(payload: Record<string, unknown>, ttlSeconds: number): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds
  const data = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url')
  const sig = crypto.createHmac('sha256', env.SESSION_SECRET).update(data).digest('base64url')
  return `${data}.${sig}`
}

export function verifySignedToken<T extends Record<string, unknown>>(token: string): (T & { exp: number }) | null {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [data, sig] = parts
  const expectedSig = crypto.createHmac('sha256', env.SESSION_SECRET).update(data).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expectedSig)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const decoded = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as T & { exp: number }
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null
    return decoded
  } catch {
    return null
  }
}

export function createSession(
  res: Response,
  role: 'customer' | 'admin',
  userId: number,
  req: Request
): string {
  const rawToken = crypto.randomBytes(32).toString('hex')
  const tokenHash = sha256(rawToken)
  const now = new Date()
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000)

  db.prepare(`
    INSERT INTO sessions (token_hash, role, user_id, expires_at, ip_address, user_agent, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    tokenHash,
    role,
    userId,
    expires.toISOString(),
    req.ip ?? '',
    String(req.headers['user-agent'] ?? '').slice(0, 250),
    now.toISOString()
  )

  const cookieName = role === 'admin' ? ADMIN_COOKIE : CUSTOMER_COOKIE
  res.cookie(cookieName, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  })

  return rawToken
}

export function destroySession(req: Request, res: Response, role: 'customer' | 'admin'): void {
  const cookieName = role === 'admin' ? ADMIN_COOKIE : CUSTOMER_COOKIE
  const rawToken = req.cookies?.[cookieName]
  if (typeof rawToken === 'string' && rawToken.length > 0) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ? AND role = ?').run(sha256(rawToken), role)
  }
  res.clearCookie(cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  })
}

export function getSessionUserId(req: Request, role: 'customer' | 'admin'): number | null {
  const cookieName = role === 'admin' ? ADMIN_COOKIE : CUSTOMER_COOKIE
  const rawToken = req.cookies?.[cookieName]
  if (typeof rawToken !== 'string' || rawToken.length < 16) return null

  const row = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ? AND role = ?')
    .get(sha256(rawToken), role) as { user_id: number; expires_at: string } | undefined

  if (!row) return null
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(rawToken))
    return null
  }
  return row.user_id
}

export interface AuthedCustomerRequest extends Request {
  customerId?: number
}

export interface AuthedAdminRequest extends Request {
  admin?: { id: number; name: string; email: string }
}

export function requireCustomer(req: AuthedCustomerRequest, res: Response, next: NextFunction): void {
  const customerId = getSessionUserId(req, 'customer')
  if (!customerId) {
    res.status(401).json({ error: 'Devam etmek için lütfen giriş yapın.' })
    return
  }
  const exists = db.prepare('SELECT id FROM customers WHERE id = ?').get(customerId) as { id: number } | undefined
  if (!exists) {
    res.status(401).json({ error: 'Oturumunuz geçersiz. Lütfen tekrar giriş yapın.' })
    return
  }
  req.customerId = customerId
  next()
}

export function requireAdmin(req: AuthedAdminRequest, res: Response, next: NextFunction): void {
  const adminId = getSessionUserId(req, 'admin')
  if (!adminId) {
    res.status(401).json({ error: 'Yönetici oturumu gerekli.' })
    return
  }
  const admin = db
    .prepare('SELECT id, name, email FROM admins WHERE id = ?')
    .get(adminId) as { id: number; name: string; email: string } | undefined
  if (!admin) {
    res.status(401).json({ error: 'Yönetici oturumu geçersiz.' })
    return
  }
  req.admin = admin
  next()
}

export function checkLockout(attemptKey: string): { locked: boolean; retryMinutes: number } {
  const row = db
    .prepare('SELECT failed_count, locked_until FROM login_attempts WHERE attempt_key = ?')
    .get(attemptKey) as { failed_count: number; locked_until: string | null } | undefined

  if (!row || !row.locked_until) return { locked: false, retryMinutes: 0 }
  const diffMs = new Date(row.locked_until).getTime() - Date.now()
  if (diffMs <= 0) {
    db.prepare('DELETE FROM login_attempts WHERE attempt_key = ?').run(attemptKey)
    return { locked: false, retryMinutes: 0 }
  }
  return { locked: true, retryMinutes: Math.max(1, Math.ceil(diffMs / 60000)) }
}

export function recordLoginFailure(attemptKey: string): { locked: boolean; retryMinutes: number } {
  const now = new Date()
  const existing = db
    .prepare('SELECT failed_count FROM login_attempts WHERE attempt_key = ?')
    .get(attemptKey) as { failed_count: number } | undefined

  const nextCount = (existing?.failed_count ?? 0) + 1
  const lockedUntil =
    nextCount >= LOCKOUT_MAX_ATTEMPTS
      ? new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
      : null

  db.prepare(`
    INSERT INTO login_attempts (attempt_key, failed_count, locked_until, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(attempt_key) DO UPDATE SET
      failed_count = excluded.failed_count,
      locked_until = excluded.locked_until,
      updated_at = excluded.updated_at
  `).run(attemptKey, nextCount, lockedUntil, now.toISOString())

  return {
    locked: Boolean(lockedUntil),
    retryMinutes: lockedUntil ? LOCKOUT_MINUTES : 0,
  }
}

export function clearLoginFailures(attemptKey: string): void {
  db.prepare('DELETE FROM login_attempts WHERE attempt_key = ?').run(attemptKey)
}

export function csrfOriginCheck(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next()
    return
  }
  const origin = req.headers.origin
  if (!origin) {
    next()
    return
  }
  const allowedOrigins = new Set<string>([
    new URL(env.APP_URL).origin,
    `http://localhost:${env.PORT}`,
    `http://127.0.0.1:${env.PORT}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])
  if (!allowedOrigins.has(origin)) {
    res.status(403).json({ error: 'Geçersiz istek kaynağı.' })
    return
  }
  next()
}

export function writeAuditLog(params: {
  actorType: 'admin' | 'customer' | 'system'
  actorId?: number | null
  actorName: string
  action: string
  entityType: string
  entityId?: string | number
  details?: Record<string, unknown>
  ipAddress?: string
}): void {
  db.prepare(`
    INSERT INTO audit_logs (
      actor_type, actor_id, actor_name, action, entity_type, entity_id, details_json, ip_address, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.actorType,
    params.actorId ?? null,
    params.actorName,
    params.action,
    params.entityType,
    String(params.entityId ?? ''),
    JSON.stringify(params.details ?? {}),
    params.ipAddress ?? '',
    new Date().toISOString()
  )
}

export function saveUploadedImage(dataUrl: string): string {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim())
  if (!match) {
    throw new Error('Geçersiz görsel formatı. Sadece PNG, JPEG veya WebP desteklenir.')
  }
  const mime = match[1]
  const buffer = Buffer.from(match[2], 'base64')
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    throw new Error('Görsel boyutu en fazla 5 MB olabilir.')
  }

  // Magic bytes validation
  const isPng = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'

  let ext: string | null = null
  if (mime === 'image/png' && isPng) ext = 'png'
  if ((mime === 'image/jpeg' || mime === 'image/jpg') && isJpeg) ext = 'jpg'
  if (mime === 'image/webp' && isWebp) ext = 'webp'

  if (!ext) {
    throw new Error('Görsel dosya içeriği uzantıyla uyuşmuyor.')
  }

  const uploadsDir = path.resolve(process.cwd(), 'uploads')
  fs.mkdirSync(uploadsDir, { recursive: true })
  const filename = `${crypto.randomUUID()}.${ext}`
  fs.writeFileSync(path.join(uploadsDir, filename), buffer)
  return `/uploads/${filename}`
}

export function slugifyTr(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}
