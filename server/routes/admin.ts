import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { buildOrderEmail, buildPreparedPhotoEmail, type OrderEmailTemplateKey, sendEmail } from '../email.js'
import { isSmtpConfigured } from '../env.js'
import {
  type AuthedAdminRequest,
  requireAdmin,
  saveUploadedImage,
  slugifyTr,
  writeAuditLog,
} from '../security.js'
import { getIstanbulNow } from '../time.js'
import { hydrateOrderDetails } from './orders.js'
import { getStoreSettingsRow, parseSizeVariants } from './public.js'

export const adminRouter = Router()
adminRouter.use(requireAdmin)

const ORDER_STATUSES = ['Yeni Sipariş', 'Ödeme Bekleniyor', 'Hazırlanıyor', 'Yolda', 'Teslim Edildi'] as const

adminRouter.get('/dashboard', (_req, res) => {
  const ist = getIstanbulNow()
  const todayDate = ist.dateStr
  const monthPrefix = todayDate.slice(0, 7)

  const todayStats = db
    .prepare(
      `SELECT COUNT(*) as cnt, COALESCE(SUM(total), 0) as rev
       FROM orders
       WHERE substr(created_at, 1, 10) = ? OR delivery_date = ?`
    )
    .get(todayDate, todayDate) as { cnt: number; rev: number }

  const monthStats = db
    .prepare(
      `SELECT COUNT(*) as cnt, COALESCE(SUM(total), 0) as rev
       FROM orders
       WHERE substr(created_at, 1, 7) = ?`
    )
    .get(monthPrefix) as { cnt: number; rev: number }

  const pendingPayments = db
    .prepare(`SELECT COUNT(*) as cnt FROM orders WHERE status = 'Ödeme Bekleniyor'`)
    .get() as { cnt: number }

  const pendingReviews = db
    .prepare(`SELECT COUNT(*) as cnt FROM reviews WHERE is_approved = 0`)
    .get() as { cnt: number }

  const todayDeliveries = db
    .prepare(`SELECT COUNT(*) as cnt FROM orders WHERE delivery_date = ?`)
    .get(todayDate) as { cnt: number }

  // Last 7 days revenue & count
  const last7Days: Array<{ date: string; label: string; revenue: number; count: number }> = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(`${todayDate}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() - i)
    const ymd = d.toISOString().slice(0, 10)
    const row = db
      .prepare(
        `SELECT COUNT(*) as cnt, COALESCE(SUM(total), 0) as rev
         FROM orders WHERE substr(created_at, 1, 10) = ?`
      )
      .get(ymd) as { cnt: number; rev: number }
    const label = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short' }).format(d)
    last7Days.push({ date: ymd, label, revenue: row.rev, count: row.cnt })
  }

  // Today's delivery schedule grouped by slot
  const todayRows = db
    .prepare(
      `SELECT id, order_number as orderNumber, status, recipient_type as recipientType,
              sender_name as senderName, sender_phone as senderPhone,
              recipient_name as recipientName, recipient_phone as recipientPhone,
              city, district, neighborhood, street, building_no as buildingNo,
              apartment_no as apartmentNo, directions, delivery_date as deliveryDate,
              delivery_slot as deliverySlot, card_note as cardNote,
              is_anonymous as isAnonymous, order_note as orderNote,
              payment_method as paymentMethod, total
       FROM orders
       WHERE delivery_date = ?
       ORDER BY delivery_slot ASC, id ASC`
    )
    .all(todayDate) as Array<Record<string, unknown>>

  const orderIds = todayRows.map((r) => Number(r.id))
  const { itemsMap, addonsMap } = hydrateOrderDetails(orderIds)

  const settings = getStoreSettingsRow()
  const groupedMap = new Map<string, Array<Record<string, unknown>>>()
  for (const slot of settings.delivery_slots) {
    groupedMap.set(slot, [])
  }
  for (const o of todayRows) {
    const id = Number(o.id)
    const slot = String(o.deliverySlot)
    const arr = groupedMap.get(slot) ?? []
    arr.push({
      ...o,
      isAnonymous: Boolean(o.isAnonymous),
      items: itemsMap.get(id) ?? [],
      addons: addonsMap.get(id) ?? [],
    })
    groupedMap.set(slot, arr)
  }

  const todaySchedule = [...groupedMap.entries()].map(([slot, orders]) => ({
    slot,
    orders,
  }))

  res.json({
    todayDate,
    kpis: {
      todayOrdersCount: todayStats.cnt,
      todayRevenue: todayStats.rev,
      monthRevenue: monthStats.rev,
      monthOrdersCount: monthStats.cnt,
      pendingPaymentsCount: pendingPayments.cnt,
      pendingReviewsCount: pendingReviews.cnt,
      todayDeliveriesCount: todayDeliveries.cnt,
    },
    last7Days,
    todaySchedule,
  })
})

adminRouter.get('/orders', (req, res) => {
  const statusFilter = String(req.query.status ?? '').trim()
  const query = String(req.query.q ?? '').trim().toLowerCase()

  let sql = `
    SELECT o.id, o.order_number as orderNumber, o.status, o.recipient_type as recipientType,
           o.sender_name as senderName, o.sender_phone as senderPhone,
           o.recipient_name as recipientName, o.recipient_phone as recipientPhone,
           o.city, o.district, o.neighborhood, o.street, o.building_no as buildingNo,
           o.apartment_no as apartmentNo, o.directions, o.delivery_date as deliveryDate,
           o.delivery_slot as deliverySlot, o.card_note as cardNote,
           o.is_anonymous as isAnonymous, o.order_note as orderNote,
           o.coupon_code as couponCode, o.discount_amount as discountAmount,
           o.receipt_image_url as receiptImageUrl, o.prepared_photo_url as preparedPhotoUrl,
           o.payment_method as paymentMethod, o.subtotal, o.delivery_fee as deliveryFee,
           o.total, o.created_at as createdAt, o.updated_at as updatedAt,
           c.email as customerEmail
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
  `
  const params: Array<string> = []
  const clauses: string[] = []

  if (statusFilter && ORDER_STATUSES.includes(statusFilter as (typeof ORDER_STATUSES)[number])) {
    clauses.push('o.status = ?')
    params.push(statusFilter)
  }
  if (query) {
    clauses.push(
      '(LOWER(o.order_number) LIKE ? OR LOWER(o.sender_name) LIKE ? OR LOWER(o.recipient_name) LIKE ? OR LOWER(o.district) LIKE ? OR LOWER(o.neighborhood) LIKE ?)'
    )
    const like = `%${query}%`
    params.push(like, like, like, like, like)
  }

  if (clauses.length > 0) {
    sql += ` WHERE ${clauses.join(' AND ')}`
  }
  sql += ' ORDER BY o.id DESC LIMIT 200'

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>
  const orderIds = rows.map((r) => Number(r.id))
  const { itemsMap, addonsMap } = hydrateOrderDetails(orderIds)

  const orders = rows.map((o) => {
    const id = Number(o.id)
    return {
      ...o,
      isAnonymous: Boolean(o.isAnonymous),
      items: itemsMap.get(id) ?? [],
      addons: addonsMap.get(id) ?? [],
    }
  })

  res.json({ orders })
})

adminRouter.patch('/orders/:id/status', async (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Geçersiz sipariş.' })
    return
  }

  const parsed = z.object({ status: z.enum(ORDER_STATUSES) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Geçersiz sipariş durumu.' })
    return
  }

  const order = db
    .prepare(
      `SELECT o.*, c.email as customer_email
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       WHERE o.id = ?`
    )
    .get(id) as
    | {
        id: number
        order_number: string
        status: string
        sender_name: string
        recipient_name: string
        delivery_date: string
        delivery_slot: string
        district: string
        neighborhood: string
        total: number
        payment_method: 'iban' | 'cash_on_delivery'
        customer_email: string
      }
    | undefined

  if (!order) {
    res.status(404).json({ error: 'Sipariş bulunamadı.' })
    return
  }

  const prevStatus = order.status
  const nextStatus = parsed.data.status
  if (prevStatus === nextStatus) {
    res.json({ ok: true, status: nextStatus })
    return
  }

  const now = new Date().toISOString()
  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, id)

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'order_status_updated',
    entityType: 'order',
    entityId: order.order_number,
    details: { from: prevStatus, to: nextStatus },
    ipAddress: req.ip,
  })

  // Prepare status notification emails
  const { itemsMap, addonsMap } = hydrateOrderDetails([id])
  const items = (itemsMap.get(id) ?? []) as Array<{ quantity: number; product_name: string; item_details?: string }>
  const addons = (addonsMap.get(id) ?? []) as Array<{ quantity: number; addon_name: string }>
  const itemsSummary = [
    ...items.map((i) =>
      i.item_details ? `${i.quantity}x ${i.product_name} (${i.item_details})` : `${i.quantity}x ${i.product_name}`
    ),
    ...addons.map((a) => `+ ${a.quantity}x ${a.addon_name}`),
  ]

  const templatesToSend: OrderEmailTemplateKey[] = []
  if (prevStatus === 'Ödeme Bekleniyor' && nextStatus !== 'Ödeme Bekleniyor') {
    templatesToSend.push('payment_confirmed')
  }
  if (nextStatus === 'Hazırlanıyor') {
    templatesToSend.push('preparing')
  } else if (nextStatus === 'Yolda') {
    templatesToSend.push('on_the_way')
  } else if (nextStatus === 'Teslim Edildi') {
    templatesToSend.push('delivered_review')
  }

  for (const templateKey of templatesToSend) {
    const emailPayload = buildOrderEmail(templateKey, {
      orderNumber: order.order_number,
      customerName: order.sender_name,
      recipientName: order.recipient_name,
      deliveryDate: order.delivery_date,
      deliverySlot: order.delivery_slot,
      district: order.district,
      neighborhood: order.neighborhood,
      total: order.total,
      paymentMethod: order.payment_method,
      itemsSummary,
    })
    await sendEmail({
      to: order.customer_email,
      subject: emailPayload.subject,
      templateKey,
      html: emailPayload.html,
    })
  }

  res.json({ ok: true, status: nextStatus, emailsTriggered: templatesToSend.length })
})

adminRouter.post('/orders/:id/prepared-photo', async (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Geçersiz sipariş.' })
    return
  }

  const order = db
    .prepare(
      `SELECT o.id, o.order_number, o.sender_name, o.recipient_name, o.delivery_slot, c.email as customer_email
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       WHERE o.id = ?`
    )
    .get(id) as
    | {
        id: number
        order_number: string
        sender_name: string
        recipient_name: string
        delivery_slot: string
        customer_email: string
      }
    | undefined

  if (!order) {
    res.status(404).json({ error: 'Sipariş bulunamadı.' })
    return
  }

  const parsed = z.object({ imageDataUrl: z.string().min(20) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Geçerli bir buket fotoğrafı yükleyin.' })
    return
  }

  let photoUrl = ''
  try {
    photoUrl = saveUploadedImage(parsed.data.imageDataUrl)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.' })
    return
  }

  db.prepare('UPDATE orders SET prepared_photo_url = ?, updated_at = ? WHERE id = ?').run(
    photoUrl,
    new Date().toISOString(),
    id
  )

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'order_prepared_photo_uploaded',
    entityType: 'order',
    entityId: order.order_number,
    ipAddress: req.ip,
  })

  const emailPayload = buildPreparedPhotoEmail({
    orderNumber: order.order_number,
    customerName: order.sender_name,
    recipientName: order.recipient_name,
    deliverySlot: order.delivery_slot,
    photoUrl,
  })

  await sendEmail({
    to: order.customer_email,
    subject: emailPayload.subject,
    templateKey: 'order_prepared_photo',
    html: emailPayload.html,
  })

  res.json({ preparedPhotoUrl: photoUrl })
})

// Products & Categories
adminRouter.get('/products', (_req, res) => {
  const products = db
    .prepare('SELECT * FROM products ORDER BY sort_order ASC, id ASC')
    .all() as Array<Record<string, unknown>>
  const links = db
    .prepare('SELECT product_id, category_id FROM product_categories')
    .all() as Array<{ product_id: number; category_id: number }>

  const linkMap = new Map<number, number[]>()
  for (const row of links) {
    const arr = linkMap.get(row.product_id) ?? []
    arr.push(row.category_id)
    linkMap.set(row.product_id, arr)
  }

  const categories = db
    .prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC')
    .all() as Array<Record<string, unknown>>

  res.json({
    products: products.map((p) => ({
      ...p,
      is_active: Boolean(p.is_active),
      sizeVariants: parseSizeVariants(String(p.size_variants_json ?? '[]')),
      categoryIds: linkMap.get(Number(p.id)) ?? [],
    })),
    categories: categories.map((c) => ({ ...c, is_active: Boolean(c.is_active) })),
  })
})

const productSchema = z.object({
  name: z.string().trim().min(2, 'Ürün adı zorunludur').max(120),
  description: z.string().trim().min(5, 'Açıklama zorunludur').max(1000),
  price: z.coerce.number().int().min(1, 'Fiyat 0 TL’den büyük olmalıdır').max(500000),
  imageUrl: z.string().trim().min(1).optional(),
  imageDataUrl: z.string().optional(),
  colorCode: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Geçerli bir hex renk kodu seçin'),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  categoryIds: z.array(z.number().int().positive()).default([]),
  sizeVariants: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        stemsNote: z.string().trim().max(80).default(''),
        priceDelta: z.coerce.number().int().min(0).max(200000).default(0),
      })
    )
    .optional()
    .default([]),
})

adminRouter.post('/products', (req: AuthedAdminRequest, res) => {
  const parsed = productSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz ürün bilgileri.' })
    return
  }
  const d = parsed.data

  let finalImage = d.imageUrl?.trim() ?? ''
  if (d.imageDataUrl) {
    try {
      finalImage = saveUploadedImage(d.imageDataUrl)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Görsel yüklenemedi.' })
      return
    }
  }
  if (!finalImage) {
    res.status(400).json({ error: 'Ürün görseli zorunludur.' })
    return
  }

  let slug = slugifyTr(d.name) || `buket-${Date.now()}`
  if (db.prepare('SELECT id FROM products WHERE slug = ?').get(slug)) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`
  }

  const now = new Date().toISOString()
  db.exec('BEGIN')
  let productId = 0
  try {
    const info = db
      .prepare(
        `INSERT INTO products (name, slug, description, price, image_url, color_code, size_variants_json, is_active, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        d.name,
        slug,
        d.description,
        d.price,
        finalImage,
        d.colorCode.toUpperCase(),
        JSON.stringify(d.sizeVariants),
        d.isActive ? 1 : 0,
        d.sortOrder,
        now,
        now
      )
    productId = Number(info.lastInsertRowid)

    const linkStmt = db.prepare('INSERT OR IGNORE INTO product_categories (product_id, category_id) VALUES (?, ?)')
    for (const catId of d.categoryIds) {
      linkStmt.run(productId, catId)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'product_created',
    entityType: 'product',
    entityId: productId,
    details: { name: d.name, price: d.price },
    ipAddress: req.ip,
  })

  res.status(201).json({ id: productId, slug })
})

adminRouter.put('/products/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Geçersiz ürün.' })
    return
  }
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
    | { id: number; image_url: string; name: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Ürün bulunamadı.' })
    return
  }

  const parsed = productSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz ürün bilgileri.' })
    return
  }
  const d = parsed.data

  let finalImage = d.imageUrl?.trim() || existing.image_url
  if (d.imageDataUrl) {
    try {
      finalImage = saveUploadedImage(d.imageDataUrl)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Görsel yüklenemedi.' })
      return
    }
  }

  const now = new Date().toISOString()
  db.exec('BEGIN')
  try {
    db.prepare(
      `UPDATE products SET name = ?, description = ?, price = ?, image_url = ?, color_code = ?, size_variants_json = ?, is_active = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      d.name,
      d.description,
      d.price,
      finalImage,
      d.colorCode.toUpperCase(),
      JSON.stringify(d.sizeVariants),
      d.isActive ? 1 : 0,
      d.sortOrder,
      now,
      id
    )

    db.prepare('DELETE FROM product_categories WHERE product_id = ?').run(id)
    const linkStmt = db.prepare('INSERT OR IGNORE INTO product_categories (product_id, category_id) VALUES (?, ?)')
    for (const catId of d.categoryIds) {
      linkStmt.run(id, catId)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'product_updated',
    entityType: 'product',
    entityId: id,
    details: { name: d.name, isActive: d.isActive },
    ipAddress: req.ip,
  })

  res.json({ ok: true })
})

adminRouter.patch('/products/:id/toggle', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT id, name, is_active FROM products WHERE id = ?').get(id) as
    | { id: number; name: string; is_active: number }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Ürün bulunamadı.' })
    return
  }
  const nextActive = existing.is_active ? 0 : 1
  db.prepare('UPDATE products SET is_active = ?, updated_at = ? WHERE id = ?').run(
    nextActive,
    new Date().toISOString(),
    id
  )
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: nextActive ? 'product_activated' : 'product_deactivated',
    entityType: 'product',
    entityId: id,
    details: { name: existing.name },
    ipAddress: req.ip,
  })
  res.json({ isActive: Boolean(nextActive) })
})

adminRouter.delete('/products/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Ürün bulunamadı.' })
    return
  }
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'product_deleted',
    entityType: 'product',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

// Categories
adminRouter.post('/categories', (req: AuthedAdminRequest, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2, 'Kategori adı zorunludur').max(60),
      sortOrder: z.coerce.number().int().min(0).max(999).default(0),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz kategori.' })
    return
  }
  let slug = slugifyTr(parsed.data.name) || `kat-${Date.now()}`
  if (db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug)) {
    slug = `${slug}-${Date.now().toString().slice(-3)}`
  }
  const info = db
    .prepare('INSERT INTO categories (name, slug, sort_order, is_active) VALUES (?, ?, ?, 1)')
    .run(parsed.data.name, slug, parsed.data.sortOrder)

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'category_created',
    entityType: 'category',
    entityId: Number(info.lastInsertRowid),
    details: { name: parsed.data.name },
    ipAddress: req.ip,
  })
  res.status(201).json({ id: Number(info.lastInsertRowid), name: parsed.data.name, slug })
})

adminRouter.delete('/categories/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Kategori bulunamadı.' })
    return
  }
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'category_deleted',
    entityType: 'category',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

// Add-ons
adminRouter.get('/addons', (_req, res) => {
  const rows = db.prepare('SELECT * FROM addons ORDER BY sort_order ASC, id ASC').all() as Array<
    Record<string, unknown>
  >
  res.json({ addons: rows.map((a) => ({ ...a, is_active: Boolean(a.is_active) })) })
})

const addonSchema = z.object({
  name: z.string().trim().min(2, 'Ek ürün adı zorunludur').max(100),
  description: z.string().trim().max(250).default(''),
  price: z.coerce.number().int().min(1, 'Fiyat 0 TL’den büyük olmalıdır').max(100000),
  imageUrl: z.string().trim().optional(),
  imageDataUrl: z.string().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
})

adminRouter.post('/addons', (req: AuthedAdminRequest, res) => {
  const parsed = addonSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz ek ürün.' })
    return
  }
  const d = parsed.data
  let finalImage = d.imageUrl?.trim() || '/addons/chocolate.svg'
  if (d.imageDataUrl) {
    try {
      finalImage = saveUploadedImage(d.imageDataUrl)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Görsel yüklenemedi.' })
      return
    }
  }
  const info = db
    .prepare('INSERT INTO addons (name, description, price, image_url, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .run(d.name, d.description, d.price, finalImage, d.isActive ? 1 : 0, d.sortOrder)

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'addon_created',
    entityType: 'addon',
    entityId: Number(info.lastInsertRowid),
    details: { name: d.name },
    ipAddress: req.ip,
  })
  res.status(201).json({ id: Number(info.lastInsertRowid) })
})

adminRouter.put('/addons/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT image_url FROM addons WHERE id = ?').get(id) as
    | { image_url: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Ek ürün bulunamadı.' })
    return
  }
  const parsed = addonSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz ek ürün.' })
    return
  }
  const d = parsed.data
  let finalImage = d.imageUrl?.trim() || existing.image_url
  if (d.imageDataUrl) {
    try {
      finalImage = saveUploadedImage(d.imageDataUrl)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Görsel yüklenemedi.' })
      return
    }
  }
  db.prepare(
    'UPDATE addons SET name = ?, description = ?, price = ?, image_url = ?, is_active = ?, sort_order = ? WHERE id = ?'
  ).run(d.name, d.description, d.price, finalImage, d.isActive ? 1 : 0, d.sortOrder, id)

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'addon_updated',
    entityType: 'addon',
    entityId: id,
    details: { name: d.name, isActive: d.isActive },
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

adminRouter.delete('/addons/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM addons WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Ek ürün bulunamadı.' })
    return
  }
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'addon_deleted',
    entityType: 'addon',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

// Delivery zones
adminRouter.get('/zones', (_req, res) => {
  const rows = db
    .prepare('SELECT id, city, district, neighborhood, delivery_fee, is_active FROM delivery_zones ORDER BY district ASC, neighborhood ASC')
    .all() as Array<Record<string, unknown>>
  res.json({ zones: rows.map((z) => ({ ...z, is_active: Boolean(z.is_active) })) })
})

adminRouter.post('/zones', (req: AuthedAdminRequest, res) => {
  const parsed = z
    .object({
      district: z.string().trim().min(2, 'İlçe adı zorunludur').max(60),
      neighborhood: z.string().trim().min(2, 'Mahalle adı zorunludur').max(100),
      deliveryFee: z.coerce.number().int().min(0).max(10000).default(0),
      isActive: z.boolean().default(true),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz bölge.' })
    return
  }
  const d = parsed.data
  const existing = db
    .prepare('SELECT id FROM delivery_zones WHERE district = ? AND neighborhood = ?')
    .get(d.district, d.neighborhood)
  if (existing) {
    res.status(409).json({ error: 'Bu mahalle zaten kayıtlı.' })
    return
  }

  const info = db
    .prepare('INSERT INTO delivery_zones (city, district, neighborhood, delivery_fee, is_active) VALUES (?, ?, ?, ?, ?)')
    .run('Antalya', d.district, d.neighborhood, d.deliveryFee, d.isActive ? 1 : 0)

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'delivery_zone_created',
    entityType: 'delivery_zone',
    entityId: Number(info.lastInsertRowid),
    details: d,
    ipAddress: req.ip,
  })
  res.status(201).json({ id: Number(info.lastInsertRowid) })
})

adminRouter.patch('/zones/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT * FROM delivery_zones WHERE id = ?').get(id) as
    | { id: number; district: string; neighborhood: string; delivery_fee: number; is_active: number }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Teslimat bölgesi bulunamadı.' })
    return
  }
  const parsed = z
    .object({
      isActive: z.boolean().optional(),
      deliveryFee: z.coerce.number().int().min(0).max(10000).optional(),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Geçersiz güncelleme verisi.' })
    return
  }

  const nextActive = parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : existing.is_active
  const nextFee = parsed.data.deliveryFee !== undefined ? parsed.data.deliveryFee : existing.delivery_fee

  db.prepare('UPDATE delivery_zones SET is_active = ?, delivery_fee = ? WHERE id = ?').run(nextActive, nextFee, id)

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'delivery_zone_updated',
    entityType: 'delivery_zone',
    entityId: id,
    details: { district: existing.district, neighborhood: existing.neighborhood, isActive: Boolean(nextActive), deliveryFee: nextFee },
    ipAddress: req.ip,
  })

  res.json({ ok: true, is_active: Boolean(nextActive), delivery_fee: nextFee })
})

// Settings & Banners
adminRouter.get('/settings', (_req, res) => {
  const settings = getStoreSettingsRow()
  const banners = db.prepare('SELECT * FROM banners ORDER BY sort_order ASC, id ASC').all() as Array<
    Record<string, unknown>
  >
  res.json({
    settings,
    banners: banners.map((b) => ({ ...b, is_active: Boolean(b.is_active) })),
  })
})

const settingsSchema = z.object({
  storeName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(30),
  whatsapp: z.string().trim().regex(/^\d{10,15}$/, 'WhatsApp numarası sadece rakamlardan oluşmalıdır (örn: 905551234567)'),
  openTime: z.string().regex(/^\d{2}:\d{2}$/, 'Geçerli açılış saati girin (SS:DD)'),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/, 'Geçerli kapanış saati girin (SS:DD)'),
  workingDays: z.array(z.number().int().min(0).max(6)),
  sameDayCutoff: z.string().regex(/^\d{2}:\d{2}$/, 'Geçerli son sipariş saati girin (SS:DD)'),
  deliverySlots: z.array(z.string().trim().min(5).max(30)).min(1, 'En az bir teslimat saat aralığı olmalıdır'),
  slotCapacity: z.coerce.number().int().min(0).max(500).default(0),
  iban: z.string().trim().min(10).max(45),
  bankName: z.string().trim().min(2).max(80),
  accountHolder: z.string().trim().min(2).max(120),
  ordersEnabled: z.boolean(),
  ordersDisabledMessage: z.string().trim().min(5).max(300),
})

adminRouter.put('/settings', (req: AuthedAdminRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz ayar bilgisi.' })
    return
  }
  const d = parsed.data
  const now = new Date().toISOString()

  db.prepare(`
    UPDATE store_settings SET
      store_name = ?, phone = ?, whatsapp = ?, open_time = ?, close_time = ?,
      working_days = ?, same_day_cutoff = ?, delivery_slots = ?, slot_capacity = ?,
      iban = ?, bank_name = ?, account_holder = ?,
      orders_enabled = ?, orders_disabled_message = ?, updated_at = ?
    WHERE id = 1
  `).run(
    d.storeName,
    d.phone,
    d.whatsapp,
    d.openTime,
    d.closeTime,
    JSON.stringify([...new Set(d.workingDays)].sort()),
    d.sameDayCutoff,
    JSON.stringify(d.deliverySlots),
    d.slotCapacity,
    d.iban,
    d.bankName,
    d.accountHolder,
    d.ordersEnabled ? 1 : 0,
    d.ordersDisabledMessage,
    now
  )

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'store_settings_updated',
    entityType: 'store_settings',
    entityId: 1,
    details: { ordersEnabled: d.ordersEnabled, sameDayCutoff: d.sameDayCutoff },
    ipAddress: req.ip,
  })

  res.json({ settings: getStoreSettingsRow() })
})

adminRouter.post('/banners', (req: AuthedAdminRequest, res) => {
  const parsed = z
    .object({
      imageUrl: z.string().trim().optional(),
      imageDataUrl: z.string().optional(),
      altText: z.string().trim().max(160).default('Kampanya görseli'),
      sortOrder: z.coerce.number().int().min(0).max(99).default(0),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: 'Geçersiz banner verisi.' })
    return
  }

  let finalImage = parsed.data.imageUrl?.trim() ?? ''
  if (parsed.data.imageDataUrl) {
    try {
      finalImage = saveUploadedImage(parsed.data.imageDataUrl)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Banner yüklenemedi.' })
      return
    }
  }
  if (!finalImage) {
    res.status(400).json({ error: 'Banner görseli zorunludur.' })
    return
  }

  const info = db
    .prepare('INSERT INTO banners (image_url, alt_text, sort_order, is_active, created_at) VALUES (?, ?, ?, 1, ?)')
    .run(finalImage, parsed.data.altText, parsed.data.sortOrder, new Date().toISOString())

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'banner_created',
    entityType: 'banner',
    entityId: Number(info.lastInsertRowid),
    ipAddress: req.ip,
  })
  res.status(201).json({ id: Number(info.lastInsertRowid) })
})

adminRouter.patch('/banners/:id/toggle', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const row = db.prepare('SELECT id, is_active FROM banners WHERE id = ?').get(id) as
    | { id: number; is_active: number }
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Banner bulunamadı.' })
    return
  }
  const next = row.is_active ? 0 : 1
  db.prepare('UPDATE banners SET is_active = ? WHERE id = ?').run(next, id)
  res.json({ isActive: Boolean(next) })
})

adminRouter.delete('/banners/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM banners WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Banner bulunamadı.' })
    return
  }
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'banner_deleted',
    entityType: 'banner',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

// Emails & Audit logs
adminRouter.get('/emails', (_req, res) => {
  const rows = db
    .prepare(
      'SELECT id, to_email as toEmail, subject, template_key as templateKey, status, error_message as errorMessage, created_at as createdAt FROM email_logs ORDER BY id DESC LIMIT 100'
    )
    .all()
  res.json({ smtpConfigured: isSmtpConfigured(), emails: rows })
})

adminRouter.get('/emails/:id', (req, res) => {
  const id = Number(req.params.id)
  const row = db
    .prepare(
      'SELECT id, to_email as toEmail, subject, template_key as templateKey, html_body as htmlBody, status, error_message as errorMessage, created_at as createdAt FROM email_logs WHERE id = ?'
    )
    .get(id)
  if (!row) {
    res.status(404).json({ error: 'E-posta kaydı bulunamadı.' })
    return
  }
  res.json({ email: row })
})

adminRouter.get('/audit-logs', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, actor_type as actorType, actor_id as actorId, actor_name as actorName,
              action, entity_type as entityType, entity_id as entityId,
              details_json as detailsJson, ip_address as ipAddress, created_at as createdAt
       FROM audit_logs ORDER BY id DESC LIMIT 150`
    )
    .all()
  res.json({ logs: rows })
})

// Flower stems (Custom Bouquet Builder)
const stemSchema = z.object({
  name: z.string().trim().min(2, 'Çiçek adı zorunludur').max(100),
  category: z.enum(['Ana Çiçek', 'Tamamlayıcı', 'Yeşillik']),
  description: z.string().trim().max(250).default(''),
  unitPrice: z.coerce.number().int().min(1, 'Birim fiyat 0 TL’den büyük olmalıdır').max(50000),
  colorCode: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Geçerli hex renk kodu seçin'),
  flowerShape: z.enum(['rose', 'peony', 'sunflower', 'lily', 'tulip', 'daisy', 'lavender', 'eucalyptus']).default('rose'),
  imageUrl: z.string().trim().optional(),
  imageDataUrl: z.string().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
})

adminRouter.get('/stems', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM flower_stems ORDER BY sort_order ASC, id ASC')
    .all() as Array<Record<string, unknown>>
  res.json({ stems: rows.map((s) => ({ ...s, is_active: Boolean(s.is_active) })) })
})

adminRouter.post('/stems', (req: AuthedAdminRequest, res) => {
  const parsed = stemSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz çiçek türü.' })
    return
  }
  const d = parsed.data
  let finalImage = d.imageUrl?.trim() || '/products/bouquet-1.webp'
  if (d.imageDataUrl) {
    try {
      finalImage = saveUploadedImage(d.imageDataUrl)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Görsel yüklenemedi.' })
      return
    }
  }
  let slug = slugifyTr(d.name) || `dal-${Date.now()}`
  if (db.prepare('SELECT id FROM flower_stems WHERE slug = ?').get(slug)) {
    slug = `${slug}-${Date.now().toString().slice(-3)}`
  }
  const info = db
    .prepare(
      `INSERT INTO flower_stems (name, slug, category, description, unit_price, color_code, flower_shape, image_url, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.name,
      slug,
      d.category,
      d.description,
      d.unitPrice,
      d.colorCode.toUpperCase(),
      d.flowerShape,
      finalImage,
      d.isActive ? 1 : 0,
      d.sortOrder
    )

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'flower_stem_created',
    entityType: 'flower_stem',
    entityId: Number(info.lastInsertRowid),
    details: { name: d.name, unitPrice: d.unitPrice },
    ipAddress: req.ip,
  })
  res.status(201).json({ id: Number(info.lastInsertRowid) })
})

adminRouter.put('/stems/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT image_url FROM flower_stems WHERE id = ?').get(id) as
    | { image_url: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Çiçek türü bulunamadı.' })
    return
  }
  const parsed = stemSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz çiçek türü.' })
    return
  }
  const d = parsed.data
  let finalImage = d.imageUrl?.trim() || existing.image_url
  if (d.imageDataUrl) {
    try {
      finalImage = saveUploadedImage(d.imageDataUrl)
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Görsel yüklenemedi.' })
      return
    }
  }
  db.prepare(
    `UPDATE flower_stems
     SET name = ?, category = ?, description = ?, unit_price = ?, color_code = ?, flower_shape = ?, image_url = ?, is_active = ?, sort_order = ?
     WHERE id = ?`
  ).run(
    d.name,
    d.category,
    d.description,
    d.unitPrice,
    d.colorCode.toUpperCase(),
    d.flowerShape,
    finalImage,
    d.isActive ? 1 : 0,
    d.sortOrder,
    id
  )
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'flower_stem_updated',
    entityType: 'flower_stem',
    entityId: id,
    details: { name: d.name, unitPrice: d.unitPrice, isActive: d.isActive },
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

adminRouter.patch('/stems/:id/toggle', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const row = db.prepare('SELECT id, name, is_active FROM flower_stems WHERE id = ?').get(id) as
    | { id: number; name: string; is_active: number }
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Çiçek türü bulunamadı.' })
    return
  }
  const next = row.is_active ? 0 : 1
  db.prepare('UPDATE flower_stems SET is_active = ? WHERE id = ?').run(next, id)
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: next ? 'flower_stem_activated' : 'flower_stem_deactivated',
    entityType: 'flower_stem',
    entityId: id,
    details: { name: row.name },
    ipAddress: req.ip,
  })
  res.json({ isActive: Boolean(next) })
})

adminRouter.delete('/stems/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM flower_stems WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Çiçek türü bulunamadı.' })
    return
  }
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'flower_stem_deleted',
    entityType: 'flower_stem',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

// Coupons CRUD
adminRouter.get('/coupons', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, code, discount_type as discountType, discount_value as discountValue,
              min_order_amount as minOrderAmount, max_uses as maxUses, used_count as usedCount,
              expires_at as expiresAt, is_active as isActive, created_at as createdAt
       FROM coupons ORDER BY id DESC`
    )
    .all() as Array<Record<string, unknown>>
  res.json({ coupons: rows.map((c) => ({ ...c, isActive: Boolean(c.isActive) })) })
})

adminRouter.post('/coupons', (req: AuthedAdminRequest, res) => {
  const parsed = z
    .object({
      code: z
        .string()
        .trim()
        .min(3, 'Kupon kodu en az 3 karakter olmalıdır')
        .max(30)
        .regex(/^[A-Za-z0-9_-]+$/, 'Kupon kodu yalnızca harf, rakam, - ve _ içerebilir'),
      discountType: z.enum(['percent', 'fixed']),
      discountValue: z.coerce.number().int().min(1).max(100000),
      minOrderAmount: z.coerce.number().int().min(0).max(500000).default(0),
      maxUses: z.coerce.number().int().min(1).max(100000).default(100),
      expiresAt: z.string().trim().max(20).optional().default(''),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz kupon bilgisi.' })
    return
  }

  const d = parsed.data
  if (d.discountType === 'percent' && d.discountValue > 90) {
    res.status(400).json({ error: 'Yüzde indirimi en fazla %90 olabilir.' })
    return
  }

  const upperCode = d.code.toUpperCase()
  if (db.prepare('SELECT id FROM coupons WHERE UPPER(code) = ?').get(upperCode)) {
    res.status(409).json({ error: 'Bu kupon kodu zaten mevcut.' })
    return
  }

  const info = db
    .prepare(
      `INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_uses, used_count, expires_at, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?)`
    )
    .run(upperCode, d.discountType, d.discountValue, d.minOrderAmount, d.maxUses, d.expiresAt, new Date().toISOString())

  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'coupon_created',
    entityType: 'coupon',
    entityId: upperCode,
    details: { discountType: d.discountType, discountValue: d.discountValue },
    ipAddress: req.ip,
  })

  res.status(201).json({ id: Number(info.lastInsertRowid), code: upperCode })
})

adminRouter.patch('/coupons/:id/toggle', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const row = db.prepare('SELECT id, code, is_active FROM coupons WHERE id = ?').get(id) as
    | { id: number; code: string; is_active: number }
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Kupon bulunamadı.' })
    return
  }
  const next = row.is_active ? 0 : 1
  db.prepare('UPDATE coupons SET is_active = ? WHERE id = ?').run(next, id)
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: next ? 'coupon_activated' : 'coupon_deactivated',
    entityType: 'coupon',
    entityId: row.code,
    ipAddress: req.ip,
  })
  res.json({ isActive: Boolean(next) })
})

adminRouter.delete('/coupons/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM coupons WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Kupon bulunamadı.' })
    return
  }
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'coupon_deleted',
    entityType: 'coupon',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})

// Customer Reviews Moderation
adminRouter.get('/reviews', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.id, r.order_id as orderId, o.order_number as orderNumber,
              r.product_id as productId, COALESCE(p.name, 'Özel Tasarım Buket') as productName,
              r.customer_name as customerName, r.rating, r.comment, r.is_approved as isApproved,
              r.created_at as createdAt
       FROM reviews r
       JOIN orders o ON o.id = r.order_id
       LEFT JOIN products p ON p.id = r.product_id
       ORDER BY r.id DESC`
    )
    .all() as Array<Record<string, unknown>>
  res.json({ reviews: rows.map((r) => ({ ...r, isApproved: Boolean(r.isApproved) })) })
})

adminRouter.patch('/reviews/:id/approve', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const row = db.prepare('SELECT id, is_approved FROM reviews WHERE id = ?').get(id) as
    | { id: number; is_approved: number }
    | undefined
  if (!row) {
    res.status(404).json({ error: 'Yorum bulunamadı.' })
    return
  }
  const parsed = z.object({ isApproved: z.boolean().optional() }).safeParse(req.body ?? {})
  const next =
    parsed.success && parsed.data.isApproved !== undefined
      ? parsed.data.isApproved
        ? 1
        : 0
      : row.is_approved
      ? 0
      : 1

  db.prepare('UPDATE reviews SET is_approved = ? WHERE id = ?').run(next, id)
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: next ? 'review_approved' : 'review_hidden',
    entityType: 'review',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ isApproved: Boolean(next) })
})

adminRouter.delete('/reviews/:id', (req: AuthedAdminRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM reviews WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Yorum bulunamadı.' })
    return
  }
  writeAuditLog({
    actorType: 'admin',
    actorId: req.admin!.id,
    actorName: req.admin!.name,
    action: 'review_deleted',
    entityType: 'review',
    entityId: id,
    ipAddress: req.ip,
  })
  res.json({ ok: true })
})
