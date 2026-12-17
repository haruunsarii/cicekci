export interface StoreSettings {
  store_name: string
  phone: string
  whatsapp: string
  open_time: string
  close_time: string
  working_days: number[]
  same_day_cutoff: string
  delivery_slots: string[]
  slot_capacity: number
  iban: string
  bank_name: string
  account_holder: string
  orders_enabled: boolean
  orders_disabled_message: string
  updated_at: string
}

export interface Banner {
  id: number
  image_url: string
  alt_text: string
  sort_order: number
  is_active?: boolean
}

export interface Category {
  id: number
  name: string
  slug: string
  sort_order?: number
  is_active?: boolean
}

export interface ProductSizeVariant {
  label: string
  stemsNote: string
  priceDelta: number
}

export interface Product {
  id: number
  name: string
  slug: string
  description: string
  price: number
  image_url: string
  color_code: string
  is_active: boolean
  sort_order?: number
  sizeVariants?: ProductSizeVariant[]
  categories: Category[]
}

export interface Addon {
  id: number
  name: string
  description: string
  price: number
  image_url: string
  is_active?: boolean
  sort_order?: number
}

export interface DeliveryZone {
  id: number
  city: string
  district: string
  neighborhood: string
  delivery_fee: number
  is_active?: boolean
}

export interface SlotDetail {
  slot: string
  available: boolean
  remaining: number | null
  isFull: boolean
}

export interface TodayAvailability {
  date: string
  time: string
  sameDayAllowed: boolean
  isWorkingDay: boolean
  availableSlots: string[]
  slotDetails?: SlotDetail[]
  reason?: string
}

export interface ReviewRecord {
  id: number
  productId: number
  productName?: string
  customerName: string
  rating: number
  comment: string
  createdAt: string
}

export interface SpecialDayRecord {
  id: number
  personName: string
  occasion: string
  month: number
  day: number
  remindDaysBefore: number
  notes: string
  createdAt: string
}

export interface CouponValidationResult {
  valid: boolean
  code: string
  discountType: 'percent' | 'fixed'
  discountValue: number
  discountAmount: number
  description: string
}

export type FlowerShape =
  | 'rose'
  | 'peony'
  | 'sunflower'
  | 'lily'
  | 'tulip'
  | 'daisy'
  | 'lavender'
  | 'eucalyptus'

export interface FlowerStem {
  id: number
  name: string
  slug: string
  category: 'Ana Çiçek' | 'Tamamlayıcı' | 'Yeşillik'
  description: string
  unit_price: number
  color_code: string
  flower_shape: FlowerShape
  image_url: string
  is_active?: boolean
  sort_order?: number
}

export type WrapStyleId = 'kraft' | 'blush' | 'linen' | 'emerald'
export type RibbonStyleId = 'bordo' | 'krem' | 'jut' | 'zumrut' | 'pudra'

export interface CustomBouquetStemSelection {
  stemId: number
  name: string
  count: number
  unitPrice: number
  colorCode: string
  flowerShape: FlowerShape
  imageUrl: string
}

export interface StorefrontPayload {
  settings: StoreSettings
  today: TodayAvailability
  banners: Banner[]
  categories: Category[]
  products: Product[]
  addons: Addon[]
  zones: DeliveryZone[]
  stems: FlowerStem[]
  reviews: ReviewRecord[]
}

export interface Customer {
  id: number
  firstName: string
  lastName: string
  phone: string
  email: string
  createdAt: string
}

export interface CustomerAddress {
  id: number
  title: string
  district: string
  neighborhood: string
  street: string
  buildingNo: string
  apartmentNo: string
  directions: string
  isDefault: boolean
  createdAt: string
}

export type OrderStatus =
  | 'Yeni Sipariş'
  | 'Ödeme Bekleniyor'
  | 'Hazırlanıyor'
  | 'Yolda'
  | 'Teslim Edildi'

export interface OrderItemRecord {
  order_id: number
  product_id: number
  product_name: string
  product_image: string
  item_details?: string
  unit_price: number
  quantity: number
}

export interface OrderAddonRecord {
  order_id: number
  addon_id: number
  addon_name: string
  unit_price: number
  quantity: number
}

export interface OrderRecord {
  id: number
  orderNumber: string
  status: OrderStatus
  recipientType: 'self' | 'other'
  senderName: string
  senderPhone: string
  recipientName: string
  recipientPhone: string
  city: string
  district: string
  neighborhood: string
  street: string
  buildingNo: string
  apartmentNo: string
  directions: string
  deliveryDate: string
  deliverySlot: string
  cardNote: string
  isAnonymous: boolean
  orderNote: string
  couponCode?: string
  discountAmount?: number
  receiptImageUrl?: string
  preparedPhotoUrl?: string
  hasReview?: boolean
  paymentMethod: 'iban' | 'cash_on_delivery'
  subtotal: number
  deliveryFee: number
  total: number
  createdAt: string
  updatedAt: string
  customerEmail?: string
  items: OrderItemRecord[]
  addons: OrderAddonRecord[]
}

export interface CartItem {
  key: string
  itemType?: 'product' | 'custom_bouquet'
  productId: number
  sizeLabel?: string
  slug: string
  name: string
  imageUrl: string
  unitPrice: number
  colorCode: string
  quantity: number
  addonIds: number[]
  customStems?: CustomBouquetStemSelection[]
  wrapStyle?: WrapStyleId
  ribbonStyle?: RibbonStyleId
  customDetails?: string
}

export interface TransitionOriginRect {
  left: number
  top: number
  width: number
  height: number
  slug: string
}
