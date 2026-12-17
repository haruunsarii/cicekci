import crypto from 'node:crypto'
import { Router } from 'express'
import * as OTPAuth from 'otpauth'
import QRCode from 'qrcode'
import { z } from 'zod'
import { db } from '../db.js'
import { buildAdminOtpEmail, sendEmail } from '../email.js'
import { env } from '../env.js'
import {
  type AuthedAdminRequest,
  checkLockout,
  clearLoginFailures,
  createSession,
  createSignedToken,
  destroySession,
  getSessionUserId,
  hashPassword,
  recordLoginFailure,
  requireAdmin,
  sha256,
  verifyPassword,
  verifySignedToken,
  writeAuditLog,
} from '../security.js'

export const adminAuthRouter = Router()

function hasAnyAdmin(): boolean {
  const row = db.prepare('SELECT COUNT(*) as c FROM admins').get() as { c: number }
  return row.c > 0
}

adminAuthRouter.get('/auth/status', (req, res) => {
  const setupRequired = !hasAnyAdmin()
  const adminId = setupRequired ? null : getSessionUserId(req, 'admin')
  const admin = adminId
    ? (db
        .prepare('SELECT id, name, email, totp_enabled as totpEnabled FROM admins WHERE id = ?')
        .get(adminId) as
        | { id: number; name: string; email: string; totpEnabled: number }
        | undefined)
    : undefined

  res.json({
    setupRequired,
    authenticated: Boolean(admin),
    admin: admin
      ? {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          totpEnabled: Boolean(admin.totpEnabled),
        }
      : null,
  })
})

adminAuthRouter.post('/setup/request-code', async (req, res) => {
  if (hasAnyAdmin()) {
    res.status(403).json({ error: 'Yönetici hesabı zaten oluşturulmuş.' })
    return
  }

  const parsed = z.object({ email: z.string().trim().email() }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' })
    return
  }

  const email = parsed.data.email.toLowerCase()
  if (email !== env.ADMIN_SETUP_EMAIL.toLowerCase()) {
    res.status(403).json({
      error: 'İlk yönetici kurulumu sadece sistemde önceden tanımlanmış yönetici e-posta adresi ile yapılabilir.',
    })
    return
  }

  const code = String(crypto.randomInt(100000, 999999))
  const codeHash = sha256(code)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString()

  db.prepare('UPDATE admin_setup_otps SET used = 1 WHERE email = ? AND used = 0').run(email)
  db.prepare(
    'INSERT INTO admin_setup_otps (email, code_hash, expires_at, attempts, used, created_at) VALUES (?, ?, ?, 0, 0, ?)'
  ).run(email, codeHash, expiresAt, now.toISOString())

  const emailContent = buildAdminOtpEmail(email, code)
  const sendResult = await sendEmail({
    to: email,
    subject: emailContent.subject,
    templateKey: 'admin_setup_otp',
    html: emailContent.html,
  })

  if (env.NODE_ENV !== 'production' && sendResult.status === 'preview') {
    console.info(`[Çiçekçiw Yerel Kurulum] ${email} için tek kullanımlık doğrulama kodu: ${code}`)
  }

  writeAuditLog({
    actorType: 'system',
    actorName: 'Kurulum Sistemi',
    action: 'admin_setup_otp_requested',
    entityType: 'admin_setup',
    entityId: email,
    ipAddress: req.ip,
  })

  res.json({
    ok: true,
    deliveryMode: sendResult.status,
    message:
      sendResult.status === 'preview'
        ? 'Doğrulama kodu oluşturuldu (yerel önizleme modunda sunucu konsoluna ve e-posta kayıtlarına yazıldı).'
        : 'Tek kullanımlık doğrulama kodu e-posta adresinize gönderildi.',
  })
})

const completeSetupSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/, 'Doğrulama kodu 6 haneli olmalıdır'),
  name: z.string().trim().min(2, 'Yönetici adı en az 2 karakter olmalıdır').max(80),
  password: z
    .string()
    .min(10, 'Şifre en az 10 karakter olmalıdır')
    .regex(/[A-Z]/, 'Şifre en az bir büyük harf içermelidir')
    .regex(/[a-z]/, 'Şifre en az bir küçük harf içermelidir')
    .regex(/[0-9]/, 'Şifre en az bir rakam içermelidir'),
})

adminAuthRouter.post('/setup/complete', (req, res) => {
  if (hasAnyAdmin()) {
    res.status(403).json({ error: 'Yönetici hesabı zaten oluşturulmuş.' })
    return
  }

  const parsed = completeSetupSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz kurulum bilgileri.' })
    return
  }

  const email = parsed.data.email.toLowerCase()
  if (email !== env.ADMIN_SETUP_EMAIL.toLowerCase()) {
    res.status(403).json({ error: 'Yetkisiz kurulum e-posta adresi.' })
    return
  }

  const otpRow = db
    .prepare(
      'SELECT id, code_hash, expires_at, attempts FROM admin_setup_otps WHERE email = ? AND used = 0 ORDER BY id DESC LIMIT 1'
    )
    .get(email) as { id: number; code_hash: string; expires_at: string; attempts: number } | undefined

  if (!otpRow) {
    res.status(400).json({ error: 'Aktif doğrulama kodu bulunamadı. Lütfen yeni kod isteyin.' })
    return
  }
  if (new Date(otpRow.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Doğrulama kodunun süresi dolmuş. Lütfen yeni kod isteyin.' })
    return
  }
  if (otpRow.attempts >= 5) {
    res.status(429).json({ error: 'Çok fazla hatalı kod denemesi. Lütfen yeni kod isteyin.' })
    return
  }

  const providedHash = sha256(parsed.data.code)
  const match =
    providedHash.length === otpRow.code_hash.length &&
    crypto.timingSafeEqual(Buffer.from(providedHash), Buffer.from(otpRow.code_hash))

  if (!match) {
    db.prepare('UPDATE admin_setup_otps SET attempts = attempts + 1 WHERE id = ?').run(otpRow.id)
    res.status(400).json({ error: 'Doğrulama kodu hatalı.' })
    return
  }

  const now = new Date().toISOString()
  const passwordHash = hashPassword(parsed.data.password)

  db.exec('BEGIN')
  let adminId = 0
  try {
    db.prepare('UPDATE admin_setup_otps SET used = 1 WHERE id = ?').run(otpRow.id)
    const info = db
      .prepare('INSERT INTO admins (name, email, password_hash, totp_enabled, created_at) VALUES (?, ?, ?, 0, ?)')
      .run(parsed.data.name, email, passwordHash, now)
    adminId = Number(info.lastInsertRowid)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  createSession(res, 'admin', adminId, req)
  writeAuditLog({
    actorType: 'admin',
    actorId: adminId,
    actorName: parsed.data.name,
    action: 'admin_initial_setup_completed',
    entityType: 'admin',
    entityId: adminId,
    ipAddress: req.ip,
  })

  res.status(201).json({
    admin: {
      id: adminId,
      name: parsed.data.name,
      email,
      totpEnabled: false,
    },
  })
})

adminAuthRouter.post('/auth/login', (req, res) => {
  if (!hasAnyAdmin()) {
    res.status(400).json({ error: 'Henüz yönetici kurulumu yapılmamış.' })
    return
  }

  const parsed = z
    .object({
      email: z.string().trim().email('Geçerli e-posta girin'),
      password: z.string().min(1, 'Şifre zorunludur'),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz giriş bilgileri.' })
    return
  }

  const email = parsed.data.email.toLowerCase()
  const lockKey = `admin:${email}:${req.ip ?? ''}`
  const lock = checkLockout(lockKey)
  if (lock.locked) {
    res.status(429).json({
      error: `Çok fazla başarısız giriş denemesi. Lütfen ${lock.retryMinutes} dakika sonra tekrar deneyin.`,
    })
    return
  }

  const admin = db
    .prepare('SELECT id, name, email, password_hash, totp_enabled FROM admins WHERE email = ?')
    .get(email) as
    | { id: number; name: string; email: string; password_hash: string; totp_enabled: number }
    | undefined

  if (!admin || !verifyPassword(parsed.data.password, admin.password_hash)) {
    const resLock = recordLoginFailure(lockKey)
    writeAuditLog({
      actorType: 'system',
      actorName: email,
      action: 'admin_login_failed',
      entityType: 'auth',
      ipAddress: req.ip,
    })
    if (resLock.locked) {
      res.status(429).json({
        error: `Çok fazla başarısız deneme. Girişler ${resLock.retryMinutes} dakika engellendi.`,
      })
      return
    }
    res.status(401).json({ error: 'E-posta veya şifre hatalı.' })
    return
  }

  clearLoginFailures(lockKey)

  if (admin.totp_enabled) {
    const pendingToken = createSignedToken({ purpose: 'admin_2fa', adminId: admin.id }, 300)
    res.json({ requiresTwoFactor: true, pendingToken })
    return
  }

  createSession(res, 'admin', admin.id, req)
  writeAuditLog({
    actorType: 'admin',
    actorId: admin.id,
    actorName: admin.name,
    action: 'admin_login_success',
    entityType: 'auth',
    entityId: admin.id,
    ipAddress: req.ip,
  })

  res.json({
    requiresTwoFactor: false,
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      totpEnabled: Boolean(admin.totp_enabled),
    },
  })
})

adminAuthRouter.post('/auth/login-2fa', (req, res) => {
  const parsed = z
    .object({
      pendingToken: z.string().min(10),
      code: z.string().trim().regex(/^\d{6}$/, '6 haneli doğrulama kodunu girin'),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz doğrulama kodu.' })
    return
  }

  const payload = verifySignedToken<{ purpose: string; adminId: number }>(parsed.data.pendingToken)
  if (!payload || payload.purpose !== 'admin_2fa') {
    res.status(401).json({ error: 'İki aşamalı doğrulama oturumu sona erdi. Lütfen tekrar giriş yapın.' })
    return
  }

  const lockKey = `admin2fa:${payload.adminId}:${req.ip ?? ''}`
  const lock = checkLockout(lockKey)
  if (lock.locked) {
    res.status(429).json({
      error: `Çok fazla hatalı kod denemesi. Lütfen ${lock.retryMinutes} dakika sonra tekrar deneyin.`,
    })
    return
  }

  const admin = db
    .prepare('SELECT id, name, email, totp_secret, totp_enabled FROM admins WHERE id = ?')
    .get(payload.adminId) as
    | { id: number; name: string; email: string; totp_secret: string | null; totp_enabled: number }
    | undefined

  if (!admin || !admin.totp_enabled || !admin.totp_secret) {
    res.status(401).json({ error: 'Yönetici 2FA yapılandırması bulunamadı.' })
    return
  }

  const totp = new OTPAuth.TOTP({
    issuer: 'Çiçekçiw',
    label: admin.email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(admin.totp_secret),
  })

  const delta = totp.validate({ token: parsed.data.code, window: 1 })
  if (delta === null) {
    recordLoginFailure(lockKey)
    res.status(401).json({ error: 'Authenticator doğrulama kodu hatalı.' })
    return
  }

  clearLoginFailures(lockKey)
  createSession(res, 'admin', admin.id, req)
  writeAuditLog({
    actorType: 'admin',
    actorId: admin.id,
    actorName: admin.name,
    action: 'admin_login_2fa_success',
    entityType: 'auth',
    entityId: admin.id,
    ipAddress: req.ip,
  })

  res.json({
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      totpEnabled: true,
    },
  })
})

adminAuthRouter.post('/auth/logout', (req, res) => {
  destroySession(req, res, 'admin')
  res.json({ ok: true })
})

adminAuthRouter.post('/auth/2fa/setup', requireAdmin, async (req: AuthedAdminRequest, res) => {
  const admin = req.admin!
  const secret = new OTPAuth.Secret({ size: 20 })
  const totp = new OTPAuth.TOTP({
    issuer: 'Çiçekçiw',
    label: admin.email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret,
  })

  const otpauthUri = totp.toString()
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 })
  const setupToken = createSignedToken(
    { purpose: '2fa_enable', adminId: admin.id, secretBase32: secret.base32 },
    600
  )

  res.json({
    qrDataUrl,
    secretBase32: secret.base32,
    setupToken,
  })
})

adminAuthRouter.post('/auth/2fa/verify', requireAdmin, (req: AuthedAdminRequest, res) => {
  const parsed = z
    .object({
      setupToken: z.string().min(10),
      code: z.string().trim().regex(/^\d{6}$/, '6 haneli doğrulama kodunu girin'),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz doğrulama kodu.' })
    return
  }

  const payload = verifySignedToken<{ purpose: string; adminId: number; secretBase32: string }>(
    parsed.data.setupToken
  )
  if (!payload || payload.purpose !== '2fa_enable' || payload.adminId !== req.admin!.id) {
    res.status(400).json({ error: 'Kurulum süresi doldu. Lütfen yeni QR kodu oluşturun.' })
    return
  }

  const totp = new OTPAuth.TOTP({
    issuer: 'Çiçekçiw',
    label: req.admin!.email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(payload.secretBase32),
  })

  if (totp.validate({ token: parsed.data.code, window: 1 }) === null) {
    res.status(400).json({ error: 'Kod doğrulanamadı. Cihaz saatinizi kontrol edip tekrar deneyin.' })
    return
  }

  db.prepare('UPDATE admins SET totp_secret = ?, totp_enabled = 1 WHERE id = ?').run(
    payload.secretBase32,
    req.admin!.id
  )

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'admin_2fa_enabled',
    entityType: 'admin',
    entityId: req.admin!.id,
    ipAddress: req.ip,
  })

  res.json({ ok: true, totpEnabled: true })
})

adminAuthRouter.post('/auth/2fa/disable', requireAdmin, (req: AuthedAdminRequest, res) => {
  const parsed = z
    .object({
      password: z.string().min(1, 'Mevcut şifrenizi girin'),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: 'Mevcut şifrenizi girin.' })
    return
  }

  const row = db
    .prepare('SELECT password_hash FROM admins WHERE id = ?')
    .get(req.admin!.id) as { password_hash: string }

  if (!verifyPassword(parsed.data.password, row.password_hash)) {
    res.status(401).json({ error: 'Şifre hatalı.' })
    return
  }

  db.prepare('UPDATE admins SET totp_secret = NULL, totp_enabled = 0 WHERE id = ?').run(req.admin!.id)

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'admin_2fa_disabled',
    entityType: 'admin',
    entityId: req.admin!.id,
    ipAddress: req.ip,
  })

  res.json({ ok: true, totpEnabled: false })
})
