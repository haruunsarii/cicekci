import crypto from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { buildOrderEmail, sendEmail } from '../email.js'
import { type AuthedCustomerRequest, requireCustomer, saveUploadedImage, writeAuditLog } from '../security.js'
import { getSlotAvailabilityWithQuota } from '../time.js'
import { getSlotCountsForDate, getStoreSettingsRow, parseSizeVariants, validateCouponForSubtotal } from './public.js'

export const ordersRouter = Router()

const WRAP_OPTIONS: Record<string, { label: string; fee: number }> = {
  kraft: { label: 'Doğal Kraft Sargı', fee: 0 },
  blush: { label: 'Pudra Mat Sargı', fee: 60 },
  linen: { label: 'Fildişi Keten', fee: 90 },
  emerald: { label: 'Zümrüt İpek', fee: 110 },
}

const RIBBON_OPTIONS: Record<string, string> = {
  bordo: 'Bordo Saten',
  krem: 'Krem İpek',
  jut: 'Doğal Jüt',
  zumrut: 'Zümrüt Yeşili',
  pudra: 'Pudra Pembe',
}

const standardOrderItemSchema = z.object({
  type: z.literal('product').optional().default('product'),
  productId: z.number().int().positive(),
  sizeLabel: z.string().trim().max(40).optional().default(''),
  quantity: z.number().int().min(1).max(20),
  addonIds: z.array(z.number().int().positive()).optional().default([]),
})

const customBouquetOrderItemSchema = z.object({
  type: z.literal('custom_bouquet'),
  quantity: z.number().int().min(1).max(20),
  wrapStyle: z.enum(['kraft', 'blush', 'linen', 'emerald']),
  ribbonStyle: z.enum(['bordo', 'krem', 'jut', 'zumrut', 'pudra']),
  stems: z
    .array(
      z.object({
        stemId: z.number().int().positive(),
        count: z.number().int().min(1).max(60),
      })
    )
    .min(1, 'Özel buket için en az bir çiçek türü seçmelisiniz'),
  addonIds: z.array(z.number().int().positive()).optional().default([]),
})

const createOrderSchema = z.object({
  recipientType: z.enum(['self', 'other']),
  recipientName: z.string().trim().max(120).optional().default(''),
  recipientPhone: z.string().trim().max(25).optional().default(''),
  district: z.string().trim().min(2, 'İlçe seçimi zorunludur').max(60),
  neighborhood: z.string().trim().min(2, 'Mahalle seçimi zorunludur').max(100),
  street: z.string().trim().min(2, 'Sokak / Cadde bilgisi zorunludur').max(140),
  buildingNo: z.string().trim().min(1, 'Bina no zorunludur').max(30),
  apartmentNo: z.string().trim().max(30).optional().default(''),
  directions: z.string().trim().max(300).optional().default(''),
  saveAddressTitle: z.string().trim().max(60).optional().default(''),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Geçerli teslimat tarihi seçiniz'),
  deliverySlot: z.string().trim().min(3, 'Teslimat saat aralığı seçiniz').max(40),
  cardNote: z.string().trim().max(400).optional().default(''),
  isAnonymous: z.boolean().optional().default(false),
  orderNote: z.string().trim().max(400).optional().default(''),
  couponCode: z.string().trim().max(40).optional().default(''),
  paymentMethod: z.enum(['iban', 'cash_on_delivery']),
  items: z
    .array(z.union([customBouquetOrderItemSchema, standardOrderItemSchema]))
    .min(1, 'Sepetinizde en az bir buket bulunmalıdır'),
})

function generateOrderNumber(): string {
  const now = new Date()
  const y = String(now.getFullYear()).slice(-2)
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const rand = crypto.randomInt(1000, 9999)
  return `CC-${y}${m}${d}-${rand}`
}

export function hydrateOrderDetails(orderIds: number[]) {
  if (orderIds.length === 0) return { itemsMap: new Map(), addonsMap: new Map() }
  const placeholders = orderIds.map(() => '?').join(',')

  const items = db
    .prepare(
      `SELECT order_id, product_id, product_name, product_image, item_details, unit_price, quantity
       FROM order_items WHERE order_id IN (${placeholders})`
    )
    .all(...orderIds) as Array<{
    order_id: number
    product_id: number
    product_name: string
    product_image: string
    item_details: string
    unit_price: number
    quantity: number
  }>

  const addons = db
    .prepare(
      `SELECT order_id, addon_id, addon_name, unit_price, quantity
       FROM order_addons WHERE order_id IN (${placeholders})`
    )
    .all(...orderIds) as Array<{
    order_id: number
    addon_id: number
    addon_name: string
    unit_price: number
    quantity: number
  }>

  const itemsMap = new Map<number, typeof items>()
  for (const it of items) {
    const arr = itemsMap.get(it.order_id) ?? []
    arr.push(it)
    itemsMap.set(it.order_id, arr)
  }

  const addonsMap = new Map<number, typeof addons>()
  for (const ad of addons) {
    const arr = addonsMap.get(ad.order_id) ?? []
    arr.push(ad)
    addonsMap.set(ad.order_id, arr)
  }

  return { itemsMap, addonsMap }
}

ordersRouter.post('/', requireCustomer, async (req: AuthedCustomerRequest, res) => {
  const settings = getStoreSettingsRow()
  if (!settings.orders_enabled) {
    res.status(400).json({ error: settings.orders_disabled_message || 'Şu anda online sipariş alamıyoruz.' })
    return
  }

  const parsed = createOrderSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Sipariş bilgileri geçersiz.' })
    return
  }

  const data = parsed.data

  if (data.paymentMethod === 'cash_on_delivery' && data.recipientType !== 'self') {
    res.status(400).json({ error: 'Kapıda ödeme sadece kendiniz için verdiğiniz siparişlerde geçerlidir.' })
    return
  }

  const customer = db
    .prepare('SELECT id, first_name, last_name, phone, email FROM customers WHERE id = ?')
    .get(req.customerId!) as {
    id: number
    first_name: string
    last_name: string
    phone: string
    email: string
  }

  const senderName = `${customer.first_name} ${customer.last_name}`.trim()
  const senderPhone = customer.phone

  let recipientName = senderName
  let recipientPhone = senderPhone
  if (data.recipientType === 'other') {
    if (data.recipientName.length < 2 || data.recipientPhone.length < 10) {
      res.status(400).json({ error: 'Başkasına gönderimlerde alıcı adı ve telefonu zorunludur.' })
      return
    }
    recipientName = data.recipientName
    recipientPhone = data.recipientPhone
  }

  // Validate delivery zone (Antalya only, active zone required)
  const zone = db
    .prepare('SELECT id, delivery_fee FROM delivery_zones WHERE district = ? AND neighborhood = ? AND is_active = 1')
    .get(data.district, data.neighborhood) as { id: number; delivery_fee: number } | undefined

  if (!zone) {
    res.status(400).json({ error: 'Seçilen Antalya mahallesi şu anda teslimat kapsamı dışındadır.' })
    return
  }

  // Validate delivery date & slot (including slot_capacity quota)
  const slotCounts = getSlotCountsForDate(data.deliveryDate)
  const schedule = getSlotAvailabilityWithQuota(settings, data.deliveryDate, slotCounts)
  if (!schedule.isWorkingDay) {
    res.status(400).json({ error: schedule.reason ?? 'Seçilen tarihte teslimat yapılmamaktadır.' })
    return
  }
  if (schedule.isSameDay && !schedule.sameDayAllowed) {
    res.status(400).json({ error: schedule.reason ?? 'Aynı gün teslimat süresi dolmuştur.' })
    return
  }
  if (!schedule.availableSlots.includes(data.deliverySlot)) {
    res.status(400).json({ error: 'Seçilen teslimat saat aralığı müsait değil veya kotası dolmuştur.' })
    return
  }

  // Verify products, custom bouquets & add-ons from database
  let subtotal = 0
  const resolvedItems: Array<{
    productId: number
    name: string
    imageUrl: string
    itemDetails: string
    unitPrice: number
    quantity: number
  }> = []
  const addonQuantityMap = new Map<number, { id: number; name: string; unitPrice: number; quantity: number }>()

  for (const item of data.items) {
    if (item.type === 'custom_bouquet') {
      const mergedCounts = new Map<number, number>()
      for (const s of item.stems) {
        mergedCounts.set(s.stemId, (mergedCounts.get(s.stemId) ?? 0) + s.count)
      }
      const totalStems = [...mergedCounts.values()].reduce((acc, c) => acc + c, 0)
      if (totalStems < 3 || totalStems > 60) {
        res.status(400).json({ error: 'Özel tasarım buket en az 3, en fazla 60 dal çiçek içerebilir.' })
        return
      }

      const wrap = WRAP_OPTIONS[item.wrapStyle]
      const ribbonLabel = RIBBON_OPTIONS[item.ribbonStyle]
      if (!wrap || !ribbonLabel) {
        res.status(400).json({ error: 'Geçersiz sargı veya kurdele seçimi.' })
        return
      }

      let unitPrice = wrap.fee
      let primaryImage = '/products/bouquet-1.webp'
      let topStemCount = -1
      const stemParts: string[] = []

      for (const [stemId, count] of mergedCounts.entries()) {
        const stemRow = db
          .prepare('SELECT id, name, unit_price, image_url FROM flower_stems WHERE id = ? AND is_active = 1')
          .get(stemId) as
          | { id: number; name: string; unit_price: number; image_url: string }
          | undefined
        if (!stemRow) {
          res.status(400).json({ error: 'Seçilen çiçek türlerinden biri şu anda aktif değil.' })
          return
        }
        unitPrice += stemRow.unit_price * count
        stemParts.push(`${count}× ${stemRow.name}`)
        if (count > topStemCount) {
          topStemCount = count
          primaryImage = stemRow.image_url
        }
      }

      const itemDetails = `${stemParts.join(', ')} · ${wrap.label} · ${ribbonLabel}`
      subtotal += unitPrice * item.quantity
      resolvedItems.push({
        productId: 0,
        name: `Özel Tasarım Buket (${totalStems} Dal)`,
        imageUrl: primaryImage,
        itemDetails,
        unitPrice,
        quantity: item.quantity,
      })
    } else {
      const prod = db
        .prepare('SELECT id, name, price, image_url, size_variants_json FROM products WHERE id = ? AND is_active = 1')
        .get(item.productId) as
        | { id: number; name: string; price: number; image_url: string; size_variants_json: string }
        | undefined
      if (!prod) {
        res.status(400).json({ error: 'Sepetteki ürünlerden biri artık satışta değil.' })
        return
      }
      const variants = parseSizeVariants(prod.size_variants_json)
      let unitPrice = prod.price
      let itemDetails = ''
      if (item.sizeLabel && variants.length > 0) {
        const matched = variants.find((v) => v.label === item.sizeLabel)
        if (!matched) {
          res.status(400).json({ error: 'Seçilen buket boyutu geçersiz.' })
          return
        }
        unitPrice = prod.price + matched.priceDelta
        if (matched.priceDelta > 0 || matched.label !== 'Standart') {
          itemDetails = `Boyut: ${matched.label}${matched.stemsNote ? ` (${matched.stemsNote})` : ''}`
        }
      }
      subtotal += unitPrice * item.quantity
      resolvedItems.push({
        productId: prod.id,
        name: prod.name,
        imageUrl: prod.image_url,
        itemDetails,
        unitPrice,
        quantity: item.quantity,
      })
    }

    const uniqueAddonIds = [...new Set(item.addonIds)]
    for (const addonId of uniqueAddonIds) {
      const addon = db
        .prepare('SELECT id, name, price FROM addons WHERE id = ? AND is_active = 1')
        .get(addonId) as { id: number; name: string; price: number } | undefined
      if (!addon) {
        res.status(400).json({ error: 'Seçilen ek ürünlerden biri şu anda aktif değil.' })
        return
      }
      subtotal += addon.price * item.quantity
      const prev = addonQuantityMap.get(addon.id)
      if (prev) {
        prev.quantity += item.quantity
      } else {
        addonQuantityMap.set(addon.id, {
          id: addon.id,
          name: addon.name,
          unitPrice: addon.price,
          quantity: item.quantity,
        })
      }
    }
  }

  let appliedCouponCode = ''
  let appliedCouponId = 0
  let discountAmount = 0
  if (data.couponCode.trim()) {
    const couponCheck = validateCouponForSubtotal(data.couponCode, subtotal)
    if (!couponCheck.valid) {
      res.status(400).json({ error: couponCheck.error })
      return
    }
    appliedCouponCode = couponCheck.code
    appliedCouponId = couponCheck.couponId
    discountAmount = couponCheck.discountAmount
  }

  const deliveryFee = zone.delivery_fee
  const total = Math.max(0, subtotal - discountAmount) + deliveryFee
  const initialStatus = data.paymentMethod === 'iban' ? 'Ödeme Bekleniyor' : 'Yeni Sipariş'
  const now = new Date().toISOString()

  let orderNumber = generateOrderNumber()
  while (db.prepare('SELECT id FROM orders WHERE order_number = ?').get(orderNumber)) {
    orderNumber = generateOrderNumber()
  }

  db.exec('BEGIN')
  let orderId = 0
  try {
    const orderInfo = db
      .prepare(
        `INSERT INTO orders (
          order_number, customer_id, status, recipient_type,
          sender_name, sender_phone, recipient_name, recipient_phone,
          city, district, neighborhood, street, building_no, apartment_no, directions,
          delivery_date, delivery_slot, card_note, is_anonymous, order_note,
          coupon_code, discount_amount,
          payment_method, subtotal, delivery_fee, total, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Antalya', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderNumber,
        customer.id,
        initialStatus,
        data.recipientType,
        senderName,
        senderPhone,
        recipientName,
        recipientPhone,
        data.district,
        data.neighborhood,
        data.street,
        data.buildingNo,
        data.apartmentNo,
        data.directions,
        data.deliveryDate,
        data.deliverySlot,
        data.cardNote,
        data.isAnonymous ? 1 : 0,
        data.orderNote,
        appliedCouponCode,
        discountAmount,
        data.paymentMethod,
        subtotal,
        deliveryFee,
        total,
        now,
        now
      )
    orderId = Number(orderInfo.lastInsertRowid)

    if (appliedCouponId > 0) {
      db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?').run(appliedCouponId)
    }

    const insertItem = db.prepare(
      'INSERT INTO order_items (order_id, product_id, product_name, product_image, item_details, unit_price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    for (const ri of resolvedItems) {
      insertItem.run(orderId, ri.productId, ri.name, ri.imageUrl, ri.itemDetails, ri.unitPrice, ri.quantity)
    }

    const insertAddon = db.prepare(
      'INSERT INTO order_addons (order_id, addon_id, addon_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)'
    )
    for (const ad of addonQuantityMap.values()) {
      insertAddon.run(orderId, ad.id, ad.name, ad.unitPrice, ad.quantity)
    }

    if (data.saveAddressTitle.trim().length >= 2) {
      db.prepare(
        `INSERT INTO customer_addresses (
          customer_id, title, district, neighborhood, street, building_no, apartment_no, directions, is_default, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(
        customer.id,
        data.saveAddressTitle.trim(),
        data.district,
        data.neighborhood,
        data.street,
        data.buildingNo,
        data.apartmentNo,
        data.directions,
        now
      )
    }

    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  const itemsSummary = [
    ...resolvedItems.map((i) =>
      i.itemDetails ? `${i.quantity}x ${i.name} (${i.itemDetails})` : `${i.quantity}x ${i.name}`
    ),
    ...[...addonQuantityMap.values()].map((a) => `+ ${a.quantity}x ${a.name}`),
  ]

  const emailPayload = buildOrderEmail('order_received', {
    orderNumber,
    customerName: senderName,
    recipientName,
    deliveryDate: data.deliveryDate,
    deliverySlot: data.deliverySlot,
    district: data.district,
    neighborhood: data.neighborhood,
    total,
    paymentMethod: data.paymentMethod,
    iban: settings.iban,
    bankName: settings.bank_name,
    accountHolder: settings.account_holder,
    itemsSummary,
  })

  await sendEmail({
    to: customer.email,
    subject: emailPayload.subject,
    templateKey: 'order_received',
    html: emailPayload.html,
  })

  res.status(201).json({
    order: {
      id: orderId,
      orderNumber,
      status: initialStatus,
      paymentMethod: data.paymentMethod,
      subtotal,
      couponCode: appliedCouponCode,
      discountAmount,
      deliveryFee,
      total,
      deliveryDate: data.deliveryDate,
      deliverySlot: data.deliverySlot,
      iban: data.paymentMethod === 'iban' ? settings.iban : undefined,
      bankName: data.paymentMethod === 'iban' ? settings.bank_name : undefined,
      accountHolder: data.paymentMethod === 'iban' ? settings.account_holder : undefined,
    },
  })
})

ordersRouter.get('/my', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const rows = db
    .prepare(
      `SELECT o.id, o.order_number as orderNumber, o.status, o.recipient_type as recipientType,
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
              EXISTS(SELECT 1 FROM reviews r WHERE r.order_id = o.id) as hasReview
       FROM orders o
       WHERE o.customer_id = ?
       ORDER BY o.id DESC`
    )
    .all(req.customerId!) as Array<Record<string, unknown>>

  const orderIds = rows.map((r) => Number(r.id))
  const { itemsMap, addonsMap } = hydrateOrderDetails(orderIds)

  const orders = rows.map((o) => {
    const id = Number(o.id)
    return {
      ...o,
      isAnonymous: Boolean(o.isAnonymous),
      hasReview: Boolean(o.hasReview),
      items: itemsMap.get(id) ?? [],
      addons: addonsMap.get(id) ?? [],
    }
  })

  res.json({ orders })
})

ordersRouter.get('/my/:orderNumber', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const orderNumber = String(req.params.orderNumber ?? '').trim()
  const row = db
    .prepare(
      `SELECT o.id, o.order_number as orderNumber, o.status, o.recipient_type as recipientType,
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
              EXISTS(SELECT 1 FROM reviews r WHERE r.order_id = o.id) as hasReview
       FROM orders o
       WHERE o.order_number = ? AND o.customer_id = ?`
    )
    .get(orderNumber, req.customerId!) as Record<string, unknown> | undefined

  if (!row) {
    res.status(404).json({ error: 'Sipariş bulunamadı.' })
    return
  }

  const id = Number(row.id)
  const { itemsMap, addonsMap } = hydrateOrderDetails([id])

  res.json({
    order: {
      ...row,
      isAnonymous: Boolean(row.isAnonymous),
      hasReview: Boolean(row.hasReview),
      items: itemsMap.get(id) ?? [],
      addons: addonsMap.get(id) ?? [],
    },
  })
})

ordersRouter.post('/my/:orderNumber/receipt', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const orderNumber = String(req.params.orderNumber ?? '').trim()
  const order = db
    .prepare('SELECT id, payment_method FROM orders WHERE order_number = ? AND customer_id = ?')
    .get(orderNumber, req.customerId!) as { id: number; payment_method: string } | undefined

  if (!order) {
    res.status(404).json({ error: 'Sipariş bulunamadı.' })
    return
  }
  if (order.payment_method !== 'iban') {
    res.status(400).json({ error: 'Dekont yalnızca Havale / EFT siparişleri için yüklenebilir.' })
    return
  }

  const parsed = z.object({ imageDataUrl: z.string().min(20) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Geçerli bir dekont görseli seçiniz.' })
    return
  }

  let receiptUrl = ''
  try {
    receiptUrl = saveUploadedImage(parsed.data.imageDataUrl)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Dekont yüklenemedi.' })
    return
  }

  db.prepare('UPDATE orders SET receipt_image_url = ?, updated_at = ? WHERE id = ?').run(
    receiptUrl,
    new Date().toISOString(),
    order.id
  )

  writeAuditLog({
    actorType: 'customer',
    actorId: req.customerId!,
    actorName: `Müşteri #${req.customerId!}`,
    action: 'customer_receipt_uploaded',
    entityType: 'order',
    entityId: orderNumber,
    ipAddress: req.ip,
  })

  res.json({ receiptImageUrl: receiptUrl })
})

ordersRouter.post('/my/:orderNumber/review', requireCustomer, (req: AuthedCustomerRequest, res) => {
  const orderNumber = String(req.params.orderNumber ?? '').trim()
  const order = db
    .prepare('SELECT id, status, sender_name FROM orders WHERE order_number = ? AND customer_id = ?')
    .get(orderNumber, req.customerId!) as { id: number; status: string; sender_name: string } | undefined

  if (!order) {
    res.status(404).json({ error: 'Sipariş bulunamadı.' })
    return
  }
  if (order.status !== 'Teslim Edildi') {
    res.status(400).json({ error: 'Yalnızca teslim edilen siparişler için değerlendirme yapılabilir.' })
    return
  }

  const existing = db.prepare('SELECT id FROM reviews WHERE order_id = ?').get(order.id)
  if (existing) {
    res.status(409).json({ error: 'Bu sipariş için zaten değerlendirme yaptınız.' })
    return
  }

  const parsed = z
    .object({
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().min(5, 'Yorumunuz en az 5 karakter olmalıdır').max(500),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz değerlendirme.' })
    return
  }

  const firstItem = db
    .prepare('SELECT product_id FROM order_items WHERE order_id = ? ORDER BY id ASC LIMIT 1')
    .get(order.id) as { product_id: number } | undefined

  const info = db
    .prepare(
      `INSERT INTO reviews (order_id, customer_id, product_id, customer_name, rating, comment, is_approved, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .run(
      order.id,
      req.customerId!,
      firstItem?.product_id ?? 0,
      order.sender_name,
      parsed.data.rating,
      parsed.data.comment,
      new Date().toISOString()
    )

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    rating: parsed.data.rating,
    comment: parsed.data.comment,
  })
})
