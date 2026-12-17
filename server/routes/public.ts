import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { getIstanbulNow, getSlotAvailabilityWithQuota } from '../time.js'

export const publicRouter = Router()

export interface SizeVariant {
  label: string
  stemsNote: string
  priceDelta: number
}

export function parseSizeVariants(raw?: string): SizeVariant[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((v) => v && typeof v.label === 'string' && typeof v.priceDelta === 'number')
      .map((v) => ({
        label: String(v.label),
        stemsNote: String(v.stemsNote ?? ''),
        priceDelta: Math.max(0, Math.round(Number(v.priceDelta))),
      }))
  } catch {
    return []
  }
}

export function getSlotCountsForDate(dateStr: string): Map<string, number> {
  const rows = db
    .prepare('SELECT delivery_slot, COUNT(*) as cnt FROM orders WHERE delivery_date = ? GROUP BY delivery_slot')
    .all(dateStr) as Array<{ delivery_slot: string; cnt: number }>
  return new Map(rows.map((r) => [r.delivery_slot, r.cnt]))
}

export function validateCouponForSubtotal(rawCode: string, subtotal: number) {
  const code = rawCode.trim().toUpperCase()
  if (!code) {
    return { valid: false as const, error: 'Kupon kodu boş olamaz.' }
  }
  const coupon = db
    .prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND is_active = 1')
    .get(code) as
    | {
        id: number
        code: string
        discount_type: 'percent' | 'fixed'
        discount_value: number
        min_order_amount: number
        max_uses: number
        used_count: number
        expires_at: string
      }
    | undefined

  if (!coupon) {
    return { valid: false as const, error: 'Geçersiz veya aktif olmayan kupon kodu.' }
  }
  if (coupon.used_count >= coupon.max_uses) {
    return { valid: false as const, error: 'Bu kupon kodunun kullanım limiti dolmuştur.' }
  }
  if (coupon.expires_at) {
    const ist = getIstanbulNow()
    if (coupon.expires_at < ist.dateStr) {
      return { valid: false as const, error: 'Bu kupon kodunun geçerlilik süresi dolmuştur.' }
    }
  }
  if (subtotal < coupon.min_order_amount) {
    return {
      valid: false as const,
      error: `Bu kupon en az ${coupon.min_order_amount} ₺ tutarındaki siparişlerde geçerlidir.`,
    }
  }

  const discountAmount =
    coupon.discount_type === 'percent'
      ? Math.min(subtotal, Math.round((subtotal * coupon.discount_value) / 100))
      : Math.min(subtotal, coupon.discount_value)

  return {
    valid: true as const,
    couponId: coupon.id,
    code: coupon.code,
    discountType: coupon.discount_type,
    discountValue: coupon.discount_value,
    discountAmount,
    description:
      coupon.discount_type === 'percent'
        ? `%${coupon.discount_value} indirim`
        : `${coupon.discount_value} ₺ indirim`,
  }
}

export function getStoreSettingsRow() {
  const row = db.prepare('SELECT * FROM store_settings WHERE id = 1').get() as {
    id: number
    store_name: string
    phone: string
    whatsapp: string
    open_time: string
    close_time: string
    working_days: string
    same_day_cutoff: string
    delivery_slots: string
    slot_capacity: number
    iban: string
    bank_name: string
    account_holder: string
    orders_enabled: number
    orders_disabled_message: string
    updated_at: string
  }

  return {
    store_name: row.store_name,
    phone: row.phone,
    whatsapp: row.whatsapp,
    open_time: row.open_time,
    close_time: row.close_time,
    working_days: JSON.parse(row.working_days) as number[],
    same_day_cutoff: row.same_day_cutoff,
    delivery_slots: JSON.parse(row.delivery_slots) as string[],
    slot_capacity: Number(row.slot_capacity ?? 0),
    iban: row.iban,
    bank_name: row.bank_name,
    account_holder: row.account_holder,
    orders_enabled: Boolean(row.orders_enabled),
    orders_disabled_message: row.orders_disabled_message,
    updated_at: row.updated_at,
  }
}

function getProductsWithCategories(onlyActive: boolean) {
  const products = db
    .prepare(
      `SELECT id, name, slug, description, price, image_url, color_code, size_variants_json, is_active, sort_order
       FROM products
       ${onlyActive ? 'WHERE is_active = 1' : ''}
       ORDER BY sort_order ASC, id ASC`
    )
    .all() as Array<{
    id: number
    name: string
    slug: string
    description: string
    price: number
    image_url: string
    color_code: string
    size_variants_json: string
    is_active: number
    sort_order: number
  }>

  const links = db
    .prepare(
      `SELECT pc.product_id, c.id as category_id, c.name, c.slug
       FROM product_categories pc
       JOIN categories c ON c.id = pc.category_id
       ${onlyActive ? 'WHERE c.is_active = 1' : ''}`
    )
    .all() as Array<{ product_id: number; category_id: number; name: string; slug: string }>

  const linkMap = new Map<number, Array<{ id: number; name: string; slug: string }>>()
  for (const row of links) {
    const arr = linkMap.get(row.product_id) ?? []
    arr.push({ id: row.category_id, name: row.name, slug: row.slug })
    linkMap.set(row.product_id, arr)
  }

  return products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price: p.price,
    image_url: p.image_url,
    color_code: p.color_code,
    sort_order: p.sort_order,
    sizeVariants: parseSizeVariants(p.size_variants_json),
    is_active: Boolean(p.is_active),
    categories: linkMap.get(p.id) ?? [],
  }))
}

publicRouter.get('/storefront', (_req, res) => {
  const settings = getStoreSettingsRow()
  const ist = getIstanbulNow()
  const slotCounts = getSlotCountsForDate(ist.dateStr)
  const todayAvailability = getSlotAvailabilityWithQuota(settings, ist.dateStr, slotCounts)

  const banners = db
    .prepare('SELECT id, image_url, alt_text, sort_order FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()

  const categories = db
    .prepare('SELECT id, name, slug, sort_order FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()

  const products = getProductsWithCategories(true)

  const addons = db
    .prepare('SELECT id, name, description, price, image_url FROM addons WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()

  const activeZones = db
    .prepare(
      'SELECT id, city, district, neighborhood, delivery_fee FROM delivery_zones WHERE is_active = 1 ORDER BY district ASC, neighborhood ASC'
    )
    .all()

  const stems = db
    .prepare(
      'SELECT id, name, slug, category, description, unit_price, color_code, flower_shape, image_url FROM flower_stems WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
    )
    .all()

  const reviews = db
    .prepare(
      `SELECT r.id, r.product_id as productId, r.customer_name as customerName, r.rating, r.comment, r.created_at as createdAt,
              COALESCE(p.name, 'Özel Tasarım Buket') as productName
       FROM reviews r
       LEFT JOIN products p ON p.id = r.product_id
       WHERE r.is_approved = 1
       ORDER BY r.id DESC
       LIMIT 12`
    )
    .all()

  res.json({
    settings,
    today: {
      date: ist.dateStr,
      time: ist.timeStr,
      sameDayAllowed: todayAvailability.sameDayAllowed,
      isWorkingDay: todayAvailability.isWorkingDay,
      availableSlots: todayAvailability.availableSlots,
      slotDetails: todayAvailability.slotDetails,
      reason: todayAvailability.reason,
    },
    banners,
    categories,
    products,
    addons,
    zones: activeZones,
    stems,
    reviews,
  })
})

publicRouter.get('/products/:slug', (req, res) => {
  const slug = String(req.params.slug ?? '').trim()
  const product = db
    .prepare(
      'SELECT id, name, slug, description, price, image_url, color_code, size_variants_json, is_active FROM products WHERE slug = ? AND is_active = 1'
    )
    .get(slug) as
    | {
        id: number
        name: string
        slug: string
        description: string
        price: number
        image_url: string
        color_code: string
        size_variants_json: string
        is_active: number
      }
    | undefined

  if (!product) {
    res.status(404).json({ error: 'Ürün bulunamadı veya satışta değil.' })
    return
  }

  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.slug
       FROM product_categories pc
       JOIN categories c ON c.id = pc.category_id
       WHERE pc.product_id = ? AND c.is_active = 1`
    )
    .all(product.id)

  const addons = db
    .prepare('SELECT id, name, description, price, image_url FROM addons WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()

  const reviews = db
    .prepare(
      `SELECT id, product_id as productId, customer_name as customerName, rating, comment, created_at as createdAt
       FROM reviews
       WHERE is_approved = 1 AND (product_id = ? OR product_id = 0)
       ORDER BY id DESC
       LIMIT 10`
    )
    .all(product.id)

  res.json({
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: product.price,
      image_url: product.image_url,
      color_code: product.color_code,
      sizeVariants: parseSizeVariants(product.size_variants_json),
      is_active: Boolean(product.is_active),
      categories,
    },
    addons,
    reviews,
  })
})

publicRouter.get('/delivery-availability', (req, res) => {
  const dateStr = String(req.query.date ?? '').trim()
  const settings = getStoreSettingsRow()
  const ist = getIstanbulNow()
  const target = dateStr || ist.dateStr
  const slotCounts = getSlotCountsForDate(target)
  const result = getSlotAvailabilityWithQuota(settings, target, slotCounts)
  res.json({
    todayDate: ist.dateStr,
    currentTime: ist.timeStr,
    targetDate: target,
    sameDayCutoff: settings.same_day_cutoff,
    ordersEnabled: settings.orders_enabled,
    ...result,
  })
})

publicRouter.post('/coupons/validate', (req, res) => {
  const parsed = z
    .object({
      code: z.string().trim().min(2, 'Kupon kodu girin'),
      subtotal: z.coerce.number().min(0),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Geçersiz kupon isteği.' })
    return
  }

  const check = validateCouponForSubtotal(parsed.data.code, parsed.data.subtotal)
  if (!check.valid) {
    res.status(400).json({ error: check.error })
    return
  }

  res.json({
    valid: true,
    code: check.code,
    discountType: check.discountType,
    discountValue: check.discountValue,
    discountAmount: check.discountAmount,
    description: check.description,
  })
})
