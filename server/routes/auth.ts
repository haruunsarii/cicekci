import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { buildSpecialDayReminderEmail, sendEmail } from '../email.js'
import {
  type AuthedCustomerRequest,
  checkLockout,
  clearLoginFailures,
  createSession,
  destroySession,
  getSessionUserId,
  hashPassword,
  recordLoginFailure,
  requireCustomer,
  verifyPassword,
} from '../security.js'

export const authRouter = Router()

const registerSchema = z.object({
  firstName: z.string().trim().min(2, 'Ad en az 2 karakter olmalıdır').max(60),
  lastName: z.string().trim().min(2, 'Soyad en az 2 karakter olmalıdır').max(60),
  phone: z.string().trim().min(10, 'Geçerli bir telefon numarası girin').max(20),
  email: z.string().trim().email('Geçerli bir e-posta adresi girin').max(120),
  password: z.string().min(6, 'Şifre en az 6 karakter olmalıdır').max(100),
})

const loginSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi girin'),
  password: z.string().min(1, 'Şifre zorunludur'),
})

const profileSchema = z.object({
  firstName: z.string().trim().min(2, 'Ad en az 2 karakter olmalıdır').max(60),
  lastName: z.string().trim().min(2, 'Soyad en az 2 karakter olmalıdır').max(60),
  phone: z.string().trim().min(10, 'Geçerli bir telefon numarası girin').max(20),
  email: z.string().trim().email('Geçerli bir e-posta adresi girin').max(120),
})

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Mevcut şifre zorunludur'),
  newPassword: z.string().min(6, 'Yeni şifre en az 6 karakter olmalıdır').max(100),
})

const addressSchema = z.object({
  title: z.string().trim().min(2, 'Adres başlığı zorunludur').max(60),
  district: z.string().trim().min(2, 'İlçe seçiniz').max(60),
  neighborhood: z.string().trim().min(2, 'Mahalle seçiniz').max(100),
  street: z.string().trim().min(2, 'Sokak / Cadde bilgisi zorunludur').max(140),
  buildingNo: z.string().trim().min(1, 'Bina no zorunludur').max(30),
  apartmentNo: z.string().trim().max(30).optional().default(''),
  directions: z.string().trim().max(250).optional().default(''),
  isDefault: z.boolean().optional().default(false),
})

function formatCustomer(row: {
  id: number
  first_name: string
  last_name: string
  phone: string
  email: string
  created_at: string
}) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    email: row.email,
    createdAt: row.created_at,
  }
}

authRouter.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz kayıt bilgileri.' })
    return
  }

  const email = parsed.data.email.toLowerCase()
  const existing = db.prepare('SELECT id FROM customers WHERE email = ?').get(email)
  if (existing) {
    res.status(409).json({ error: 'Bu e-posta adresi ile kayıtlı bir hesap zaten var.' })
    return
  }

  const now = new Date().toISOString()
  const passwordHash = hashPassword(parsed.data.password)
  const info = db
    .prepare(
      `INSERT INTO customers (first_name, last_name, phone, email, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(parsed.data.firstName, parsed.data.lastName, parsed.data.phone, email, passwordHash, now, now)

  const customerId = Number(info.lastInsertRowid)
  createSession(res, 'customer', customerId, req)

  const customer = db
    .prepare('SELECT id, first_name, last_name, phone, email, created_at FROM customers WHERE id = ?')
    .get(customerId) as {
    id: number
    first_name: string
    last_name: string
    phone: string
    email: string
    created_at: string
  }

  res.status(201).json({ customer: formatCustomer(customer) })
})

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz giriş bilgileri.' })
    return
  }

  const email = parsed.data.email.toLowerCase()
  const lockKey = `customer:${email}:${req.ip ?? ''}`
  const lock = checkLockout(lockKey)
  if (lock.locked) {
    res.status(429).json({
      error: `Çok fazla başarısız deneme yapıldı. Lütfen ${lock.retryMinutes} dakika sonra tekrar deneyin.`,
    })
    return
  }

  const customer = db
    .prepare('SELECT id, first_name, last_name, phone, email, password_hash, created_at FROM customers WHERE email = ?')
    .get(email) as
    | {
        id: number
        first_name: string
        last_name: string
        phone: string
        email: string
        password_hash: string
        created_at: string
      }
    | undefined

  if (!customer || !verifyPassword(parsed.data.password, customer.password_hash)) {
    const resLock = recordLoginFailure(lockKey)
    if (resLock.locked) {
      res.status(429).json({
        error: `Çok fazla başarısız deneme yapıldı. Hesabınız ${resLock.retryMinutes} dakika süreyle geçici olarak kilitlendi.`,
      })
      return
    }
    res.status(401).json({ error: 'E-posta veya şifre hatalı.' })
    return
  }

  clearLoginFailures(lockKey)
  createSession(res, 'customer', customer.id, req)
  res.json({ customer: formatCustomer(customer) })
})

authRouter.post('/logout', (req, res) => {
  destroySession(req, res, 'customer')
  res.json({ ok: true })
})

authRouter.get('/me', (req, res) => {
  const customerId = getSessionUserId(req, 'customer')
  if (!customerId) {
    res.json({ customer: null })
    return
  }
  const customer = db
    .prepare('SELECT id, first_name, last_name, phone, email, created_at FROM customers WHERE id = ?')
    .get(customerId) as
    | {
        id: number
        first_name: string
        last_name: string
        phone: string
        email: string
        created_at: string
      }
    | undefined

  res.json({ customer: customer ? formatCustomer(customer) : null })
})

authRouter.put('/profile', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const parsed = profileSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz profil bilgileri.' })
    return
  }

  const email = parsed.data.email.toLowerCase()
  const conflict = db
    .prepare('SELECT id FROM customers WHERE email = ? AND id != ?')
    .get(email, req.customerId!)
  if (conflict) {
    res.status(409).json({ error: 'Bu e-posta adresi başka bir hesap tarafından kullanılıyor.' })
    return
  }

  const now = new Date().toISOString()
  db.prepare(
    `UPDATE customers SET first_name = ?, last_name = ?, phone = ?, email = ?, updated_at = ? WHERE id = ?`
  ).run(parsed.data.firstName, parsed.data.lastName, parsed.data.phone, email, now, req.customerId!)

  const updated = db
    .prepare('SELECT id, first_name, last_name, phone, email, created_at FROM customers WHERE id = ?')
    .get(req.customerId!) as {
    id: number
    first_name: string
    last_name: string
    phone: string
    email: string
    created_at: string
  }

  res.json({ customer: formatCustomer(updated) })
})

authRouter.put('/password', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const parsed = passwordSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz şifre bilgisi.' })
    return
  }

  const row = db
    .prepare('SELECT password_hash FROM customers WHERE id = ?')
    .get(req.customerId!) as { password_hash: string }

  if (!verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Mevcut şifreniz hatalı.' })
    return
  }

  db.prepare('UPDATE customers SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(parsed.data.newPassword),
    new Date().toISOString(),
    req.customerId!
  )
  res.json({ ok: true })
})

authRouter.get('/addresses', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, title, district, neighborhood, street, building_no as buildingNo,
              apartment_no as apartmentNo, directions, is_default as isDefault, created_at as createdAt
       FROM customer_addresses
       WHERE customer_id = ?
       ORDER BY is_default DESC, id DESC`
    )
    .all(req.customerId!) as Array<Record<string, unknown>>

  res.json({
    addresses: rows.map((r) => ({ ...r, isDefault: Boolean(r.isDefault) })),
  })
})

authRouter.post('/addresses', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const parsed = addressSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz adres bilgisi.' })
    return
  }

  const zone = db
    .prepare('SELECT id FROM delivery_zones WHERE district = ? AND neighborhood = ? AND is_active = 1')
    .get(parsed.data.district, parsed.data.neighborhood)
  if (!zone) {
    res.status(400).json({ error: 'Seçilen ilçe ve mahalle şu anda aktif teslimat bölgesi değildir.' })
    return
  }

  if (parsed.data.isDefault) {
    db.prepare('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?').run(req.customerId!)
  }

  const info = db
    .prepare(
      `INSERT INTO customer_addresses (
        customer_id, title, district, neighborhood, street, building_no, apartment_no, directions, is_default, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.customerId!,
      parsed.data.title,
      parsed.data.district,
      parsed.data.neighborhood,
      parsed.data.street,
      parsed.data.buildingNo,
      parsed.data.apartmentNo,
      parsed.data.directions,
      parsed.data.isDefault ? 1 : 0,
      new Date().toISOString()
    )

  const address = db
    .prepare(
      `SELECT id, title, district, neighborhood, street, building_no as buildingNo,
              apartment_no as apartmentNo, directions, is_default as isDefault, created_at as createdAt
       FROM customer_addresses WHERE id = ?`
    )
    .get(Number(info.lastInsertRowid)) as Record<string, unknown>

  res.status(201).json({ address: { ...address, isDefault: Boolean(address.isDefault) } })
})

authRouter.delete('/addresses/:id', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Geçersiz adres.' })
    return
  }
  const info = db
    .prepare('DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?')
    .run(id, req.customerId!)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Adres bulunamadı.' })
    return
  }
  res.json({ ok: true })
})

// Favorites
authRouter.get('/favorites', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const rows = db
    .prepare('SELECT product_id FROM customer_favorites WHERE customer_id = ?')
    .all(req.customerId!) as Array<{ product_id: number }>
  res.json({ productIds: rows.map((r) => r.product_id) })
})

authRouter.post('/favorites/:productId/toggle', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const productId = Number(req.params.productId)
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Geçersiz ürün.' })
    return
  }
  const prod = db.prepare('SELECT id FROM products WHERE id = ? AND is_active = 1').get(productId)
  if (!prod) {
    res.status(404).json({ error: 'Ürün bulunamadı.' })
    return
  }

  const existing = db
    .prepare('SELECT 1 FROM customer_favorites WHERE customer_id = ? AND product_id = ?')
    .get(req.customerId!, productId)

  let favorited = false
  if (existing) {
    db.prepare('DELETE FROM customer_favorites WHERE customer_id = ? AND product_id = ?').run(
      req.customerId!,
      productId
    )
    favorited = false
  } else {
    db.prepare('INSERT INTO customer_favorites (customer_id, product_id) VALUES (?, ?)').run(
      req.customerId!,
      productId
    )
    favorited = true
  }

  const rows = db
    .prepare('SELECT product_id FROM customer_favorites WHERE customer_id = ?')
    .all(req.customerId!) as Array<{ product_id: number }>

  res.json({ favorited, productIds: rows.map((r) => r.product_id) })
})

// Special Days Reminder
const specialDaySchema = z.object({
  personName: z.string().trim().min(2, 'Kişi adı en az 2 karakter olmalıdır').max(80),
  occasion: z.string().trim().min(2, 'Özel gün türü seçiniz').max(60),
  month: z.coerce.number().int().min(1).max(12),
  day: z.coerce.number().int().min(1).max(31),
  remindDaysBefore: z.coerce.number().int().min(0).max(30).default(3),
  notes: z.string().trim().max(200).optional().default(''),
})

authRouter.get('/special-days', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, person_name as personName, occasion, month, day,
              remind_days_before as remindDaysBefore, notes, created_at as createdAt
       FROM special_days
       WHERE customer_id = ?
       ORDER BY month ASC, day ASC, id DESC`
    )
    .all(req.customerId!)
  res.json({ specialDays: rows })
})

authRouter.post('/special-days', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const parsed = specialDaySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz özel gün bilgisi.' })
    return
  }
  const d = parsed.data
  const info = db
    .prepare(
      `INSERT INTO special_days (customer_id, person_name, occasion, month, day, remind_days_before, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(req.customerId!, d.personName, d.occasion, d.month, d.day, d.remindDaysBefore, d.notes, new Date().toISOString())

  const created = db
    .prepare(
      `SELECT id, person_name as personName, occasion, month, day,
              remind_days_before as remindDaysBefore, notes, created_at as createdAt
       FROM special_days WHERE id = ?`
    )
    .get(Number(info.lastInsertRowid))

  res.status(201).json({ specialDay: created })
})

authRouter.delete('/special-days/:id', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const id = Number(req.params.id)
  const info = db
    .prepare('DELETE FROM special_days WHERE id = ? AND customer_id = ?')
    .run(id, req.customerId!)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Özel gün kaydı bulunamadı.' })
    return
  }
  res.json({ ok: true })
})

const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
]

authRouter.post('/special-days/:id/test-reminder', requireCustomer, async (req: AuthedCustomerRequest, res) => {
  const id = Number(req.params.id)
  const row = db
    .prepare('SELECT * FROM special_days WHERE id = ? AND customer_id = ?')
    .get(id, req.customerId!) as
    | { id: number; person_name: string; occasion: string; month: number; day: number; remind_days_before: number }
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Özel gün kaydı bulunamadı.' })
    return
  }
  const customer = db
    .prepare('SELECT first_name, last_name, email FROM customers WHERE id = ?')
    .get(req.customerId!) as { first_name: string; last_name: string; email: string }

  const dateLabel = `${row.day} ${MONTHS_TR[row.month - 1] ?? ''}`
  const emailContent = buildSpecialDayReminderEmail({
    customerName: `${customer.first_name} ${customer.last_name}`.trim(),
    personName: row.person_name,
    occasion: row.occasion,
    dateLabel,
    daysLeft: row.remind_days_before,
  })
  const sendRes = await sendEmail({
    to: customer.email,
    subject: emailContent.subject,
    templateKey: 'special_day_reminder',
    html: emailContent.html,
  })
  res.json({ ok: true, status: sendRes.status })
})
