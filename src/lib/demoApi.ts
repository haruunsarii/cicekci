import { ApiError } from './apiError'
import { assetUrl } from './assets'
import { RIBBON_OPTIONS, WRAP_OPTIONS } from './bouquetConfig'
import type {
  Addon,
  Banner,
  Category,
  CouponValidationResult,
  Customer,
  CustomerAddress,
  DeliveryZone,
  FlowerShape,
  FlowerStem,
  OrderRecord,
  OrderStatus,
  Product,
  ProductSizeVariant,
  SlotDetail,
  SpecialDayRecord,
  StoreSettings,
  TodayAvailability,
  WrapStyleId,
  RibbonStyleId,
} from '../types'

const DEMO_DB_KEY = 'cicekci_demo_db_v1'
const CART_STORAGE_KEY = 'cicekci_cart_v1'

interface DemoCustomer extends Customer {
  password: string
}

interface DemoProduct extends Omit<Product, 'categories'> {
  categoryIds: number[]
}

interface DemoCoupon {
  id: number
  code: string
  discountType: 'percent' | 'fixed'
  discountValue: number
  minOrderAmount: number
  maxUses: number
  usedCount: number
  expiresAt: string
  isActive: boolean
  createdAt: string
}

interface DemoReview {
  id: number
  orderId: number
  orderNumber: string
  productId: number
  productName: string
  customerId: number
  customerName: string
  rating: number
  comment: string
  isApproved: boolean
  createdAt: string
}

interface DemoEmail {
  id: number
  toEmail: string
  subject: string
  templateKey: string
  status: 'sent' | 'preview' | 'failed'
  errorMessage: string
  htmlBody: string
  createdAt: string
}

interface DemoAuditLog {
  id: number
  actorType: string
  actorName: string
  action: string
  entityType: string
  entityId: string
  detailsJson: string
  ipAddress: string
  createdAt: string
}

interface DemoOrder extends OrderRecord {
  customerId: number
}

interface DemoDb {
  nextId: number
  settings: StoreSettings
  banners: Banner[]
  categories: Category[]
  products: DemoProduct[]
  addons: Addon[]
  zones: DeliveryZone[]
  stems: FlowerStem[]
  coupons: DemoCoupon[]
  reviews: DemoReview[]
  customers: DemoCustomer[]
  addresses: Array<CustomerAddress & { customerId: number }>
  favorites: Record<number, number[]>
  specialDays: Array<SpecialDayRecord & { customerId: number }>
  orders: DemoOrder[]
  emails: DemoEmail[]
  auditLogs: DemoAuditLog[]
  currentCustomerId: number | null
  admin: {
    id: number
    name: string
    email: string
    password: string
    totpEnabled: boolean
    totpSecret: string | null
  }
  adminAuthenticated: boolean
  pendingAdminToken: string | null
  pending2faSecret: string | null
}

function getIstanbulNow() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const map = new Map(parts.map((p) => [p.type, p.value]))
  const year = map.get('year') ?? '2026'
  const month = map.get('month') ?? '01'
  const day = map.get('day') ?? '01'
  const hour = map.get('hour') === '24' ? '00' : (map.get('hour') ?? '10')
  const minute = map.get('minute') ?? '00'
  const dateStr = `${year}-${month}-${day}`
  const timeStr = `${hour}:${minute}`
  const dow = new Date(`${dateStr}T12:00:00Z`).getUTCDay()
  return { dateStr, timeStr, dow, minutesNow: Number(hour) * 60 + Number(minute) }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function slugifyTr(input: string): string {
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

function createInitialDb(): DemoDb {
  const now = new Date().toISOString()
  const ist = getIstanbulNow()
  const defaultVariants: ProductSizeVariant[] = [
    { label: 'Standart', stemsNote: 'Klasik dolgunluk', priceDelta: 0 },
    { label: 'Büyük', stemsNote: '+%45 ekstra çiçek', priceDelta: 450 },
    { label: 'Deluxe', stemsNote: 'Gösterişli özel aranjman', priceDelta: 950 },
  ]

  const zonesRaw: Array<[string, string, number, number]> = [
    ['Muratpaşa', 'Fener', 0, 1],
    ['Muratpaşa', 'Şirinyalı', 0, 1],
    ['Muratpaşa', 'Çağlayan', 0, 1],
    ['Muratpaşa', 'Güzeloba', 75, 1],
    ['Muratpaşa', 'Yeşilbahçe', 0, 1],
    ['Muratpaşa', 'Gençlik', 0, 1],
    ['Muratpaşa', 'Kızılsaray', 0, 1],
    ['Muratpaşa', 'Meltem', 0, 1],
    ['Muratpaşa', 'Bahçelievler', 0, 1],
    ['Muratpaşa', 'Yüksekalan', 0, 1],
    ['Muratpaşa', 'Etiler', 0, 1],
    ['Muratpaşa', 'Kırcami', 50, 1],
    ['Muratpaşa', 'Ermenek', 120, 0],
    ['Konyaaltı', 'Liman', 50, 1],
    ['Konyaaltı', 'Hurma', 75, 1],
    ['Konyaaltı', 'Gürsu', 50, 1],
    ['Konyaaltı', 'Altınkum', 50, 1],
    ['Konyaaltı', 'Arapsuyu', 50, 1],
    ['Konyaaltı', 'Uncalı', 60, 1],
    ['Konyaaltı', 'Molla Yusuf', 75, 1],
    ['Konyaaltı', 'Sarısu', 100, 1],
    ['Konyaaltı', 'Toros', 60, 1],
    ['Konyaaltı', 'Siteler', 60, 1],
    ['Kepez', 'Dokuma (Fabrikalar)', 75, 1],
    ['Kepez', 'Özgürlük', 75, 1],
    ['Kepez', 'Kültür', 75, 1],
    ['Kepez', 'Ahatlı', 75, 1],
    ['Kepez', 'Yeni Emek', 90, 1],
    ['Kepez', 'Gülveren', 80, 1],
    ['Kepez', 'Barış', 90, 1],
    ['Kepez', 'Varsak Karşıyaka', 140, 0],
    ['Kepez', 'Kepezaltı', 120, 0],
    ['Aksu', 'Altıntaş', 120, 1],
    ['Aksu', 'Kundu', 150, 1],
    ['Aksu', 'Pınarlı', 180, 0],
    ['Aksu', 'Çalkaya', 160, 0],
    ['Döşemealtı', 'Yeniköy', 180, 1],
    ['Döşemealtı', 'Yeşilbayır', 180, 1],
    ['Döşemealtı', 'Bahçeyaka', 200, 0],
    ['Döşemealtı', 'Çıplaklı', 220, 0],
  ]

  const stemsRaw: Array<[string, string, FlowerStem['category'], string, number, string, FlowerShape, string, number]> = [
    ['Kırmızı Ekvador Gülü', 'kirmizi-ekvador-gulu', 'Ana Çiçek', 'Uzun ömürlü kadife kırmızı gül dalı', 145, '#8B1E2E', 'rose', '/stems/kirmizi-ekvador-gulu.png', 1],
    ['Saf Beyaz Gül', 'saf-beyaz-gul', 'Ana Çiçek', 'Zarif ve duru beyaz gül dalı', 140, '#F4EFE6', 'rose', '/stems/saf-beyaz-gul.png', 2],
    ['Pudra Pembe Şakayık', 'pudra-pembe-sakayik', 'Ana Çiçek', 'Katmerli pastel pembe şakayık dalı', 240, '#E8B4C0', 'peony', '/stems/pudra-pembe-sakayik.png', 3],
    ['Mercan Şakayık', 'mercan-sakayik', 'Ana Çiçek', 'Canlı mercan tonlarında dolgun şakayık', 250, '#D46A5B', 'peony', '/stems/mercan-sakayik.png', 4],
    ['Güneş Ayçiçeği', 'gunes-aycicegi', 'Ana Çiçek', 'Enerjik altın sarısı büyük ayçiçeği', 130, '#E3A325', 'sunflower', '/stems/gunes-aycicegi.png', 5],
    ['Beyaz Casablanca Lilyum', 'beyaz-casablanca-lilyum', 'Ana Çiçek', 'Mis kokulu çok tomurcuklu beyaz zambak', 210, '#EEF2ED', 'lily', '/stems/beyaz-casablanca-lilyum.png', 6],
    ['Bahar Lalesi', 'bahar-lalesi', 'Ana Çiçek', 'Renkli taze mevsim lalesi dalı', 95, '#D14D68', 'tulip', '/stems/bahar-lalesi.png', 7],
    ['Kır Papatyası', 'kir-papatyasi', 'Tamamlayıcı', 'Neşeli beyaz yapraklı kır papatyası dalı', 75, '#F6F2E4', 'daisy', '/stems/kir-papatyasi.png', 8],
    ['Toros Lavanta Demeti', 'toros-lavanta-demeti', 'Tamamlayıcı', 'Doğal kokulu lavanta başakları', 85, '#6E786E', 'lavender', '/stems/toros-lavanta-demeti.png', 9],
    ['Gümüş Okaliptus & Cipso', 'gumus-okaliptus-cipso', 'Yeşillik', 'Bukete hacim ve ferahlık katan yeşillik', 65, '#6D8B7B', 'eucalyptus', '/stems/gumus-okaliptus-cipso.png', 10],
  ]

  return {
    nextId: 200,
    settings: {
      store_name: 'Çiçekçi',
      phone: '+90 555 000 00 00',
      whatsapp: '905550000000',
      open_time: '09:00',
      close_time: '19:00',
      working_days: [0, 1, 2, 3, 4, 5, 6],
      same_day_cutoff: '16:00',
      delivery_slots: ['09:00-12:00', '12:00-15:00', '15:00-18:00'],
      slot_capacity: 12,
      iban: 'TR12 0006 2000 0000 0006 2987 41',
      bank_name: 'Garanti BBVA',
      account_holder: 'Çiçekçi Çiçekçilik Tic. Ltd. Şti.',
      orders_enabled: true,
      orders_disabled_message: 'Şu anda online sipariş alamıyoruz.',
      updated_at: now,
    },
    banners: [
      { id: 1, image_url: '/banners/banner-1.jpg', alt_text: 'Pudra şakayıklar ve ipek kurdeleli özel buket seçkisi', sort_order: 1, is_active: true },
      { id: 2, image_url: '/banners/banner-2.jpg', alt_text: 'Kadife kırmızı güllerle hazırlanan romantik koleksiyon', sort_order: 2, is_active: true },
      { id: 3, image_url: '/banners/banner-3.jpg', alt_text: 'Akdeniz kır çiçekleri ve okaliptus mevsim buketi', sort_order: 3, is_active: true },
    ],
    categories: [
      { id: 1, name: 'Güller', slug: 'guller', sort_order: 1, is_active: true },
      { id: 2, name: 'Şakayıklar', slug: 'sakayiklar', sort_order: 2, is_active: true },
      { id: 3, name: 'Kır Çiçekleri', slug: 'kir-cicekleri', sort_order: 3, is_active: true },
      { id: 4, name: 'Sevgililer Günü', slug: 'sevgililer-gunu', sort_order: 4, is_active: true },
      { id: 5, name: 'Doğum Günü', slug: 'dogum-gunu', sort_order: 5, is_active: true },
      { id: 6, name: 'Yeni Doğan', slug: 'yeni-dogan', sort_order: 6, is_active: true },
    ],
    products: [
      {
        id: 1,
        name: 'Kırmızı Kadife Gül Buketi',
        slug: 'kirmizi-kadife-gul-buketi',
        description: 'İthal ekvador kadife kırmızı güller, taze yeşillikler, doğal kraft ambalaj ve bordo saten kurdele ile özenle bağlanan zamansız tutku buketi.',
        price: 1850,
        image_url: '/products/bouquet-1.webp',
        color_code: '#5B1220',
        is_active: true,
        sort_order: 1,
        categoryIds: [1, 4],
        sizeVariants: defaultVariants,
      },
      {
        id: 2,
        name: 'Pudra Şakayık & Beyaz Gül',
        slug: 'pudra-sakayik-beyaz-gul',
        description: 'Katmerli pudra pembe şakayıklar, krem çardak gülleri ve gümüş okaliptus yapraklarının yumuşak pastel kâğıtla buluştuğu zarif aranjman.',
        price: 2650,
        image_url: '/products/bouquet-2.webp',
        color_code: '#E8C4CC',
        is_active: true,
        sort_order: 2,
        categoryIds: [2, 5],
        sizeVariants: defaultVariants,
      },
      {
        id: 3,
        name: 'Güneş Işığı Ayçiçeği Buketi',
        slug: 'gunes-isigi-aycicegi-buketi',
        description: 'Canlı sarı ayçiçekleri, taze bahçe yeşillikleri ve hasır jüt ip detaylarıyla günün her anına sıcak bir enerji taşıyan neşeli buket.',
        price: 1350,
        image_url: '/products/bouquet-3.webp',
        color_code: '#C98A1A',
        is_active: true,
        sort_order: 3,
        categoryIds: [3, 5],
        sizeVariants: defaultVariants,
      },
      {
        id: 4,
        name: 'Beyaz Casablanca Lilyum',
        slug: 'beyaz-casablanca-lilyum',
        description: 'Yoğun kokulu beyaz casablanca zambakları ve açmaya hazır taze tomurcuklarıyla saf, duru ve göz alıcı bir tebrik buketi.',
        price: 1950,
        image_url: '/products/bouquet-4.webp',
        color_code: '#D8E4DC',
        is_active: true,
        sort_order: 4,
        categoryIds: [6, 1],
        sizeVariants: defaultVariants,
      },
      {
        id: 5,
        name: 'Bahar Rüyası Renkli Laleler',
        slug: 'bahar-ruyasi-renkli-laleler',
        description: 'Kırmızı, sarı, pembe ve mor lalelerin canlı uyumunu gri mat ambalaj ve pembe kurdele ile dengeleyen modern bahar seçkisi.',
        price: 1650,
        image_url: '/products/bouquet-5.webp',
        color_code: '#C84B61',
        is_active: true,
        sort_order: 5,
        categoryIds: [5, 3],
        sizeVariants: defaultVariants,
      },
      {
        id: 6,
        name: 'Toros Lavanta & Okaliptus',
        slug: 'toros-lavanta-okaliptus',
        description: 'Mis kokulu lavanta başakları, başak pampasları ve yuvarlak yapraklı okaliptus dallarının ham keten sargıyla sunulan doğal buketi.',
        price: 1250,
        image_url: '/products/bouquet-6.webp',
        color_code: '#3E4F46',
        is_active: true,
        sort_order: 6,
        categoryIds: [3],
        sizeVariants: defaultVariants,
      },
      {
        id: 7,
        name: 'Kır Papatyaları & Mavi Esinti',
        slug: 'kir-papatyalari-mavi-esinti',
        description: 'Büyük beyaz papatyalar, cipso dokunuşları ve mavi peygamber çiçekleriyle Akdeniz sabahlarını anımsatan ferah ve içten tasarım.',
        price: 1400,
        image_url: '/products/bouquet-7.webp',
        color_code: '#A8C4DC',
        is_active: true,
        sort_order: 7,
        categoryIds: [3, 6],
        sizeVariants: defaultVariants,
      },
      {
        id: 8,
        name: 'Saf Beyaz Gül & Cipso',
        slug: 'saf-beyaz-gul-cipso',
        description: 'Kar beyazı güllerin narin cipso bulutlarıyla sarmalandığı, fildişi ambalaj ve krem kurdele ile tamamlanan asil buket.',
        price: 2150,
        image_url: '/products/bouquet-9.webp',
        color_code: '#E9E2D6',
        is_active: true,
        sort_order: 8,
        categoryIds: [1, 6],
        sizeVariants: defaultVariants,
      },
      {
        id: 9,
        name: 'Mercan Şakayık & Şeftali Ranunculus',
        slug: 'mercan-sakayik-seftali-ranunculus',
        description: 'Mercan tonlu büyük şakayıklar, şeftali rengi ranunculus çiçekleri ve okaliptus sürgünleriyle hazırlanmış imza koleksiyon buketi.',
        price: 2850,
        image_url: '/products/bouquet-10.webp',
        color_code: '#C86452',
        is_active: true,
        sort_order: 9,
        categoryIds: [2, 4],
        sizeVariants: defaultVariants,
      },
    ],
    addons: [
      { id: 1, name: 'El Yapımı Belçika Çikolatası', description: '12 adet fındıklı ve sütlü pralin kutusu', price: 380, image_url: '/addons/chocolate.svg', is_active: true, sort_order: 1 },
      { id: 2, name: 'Minimalist Cam Vazo', description: 'Buketinize uyumlu şeffaf silindir cam vazo', price: 420, image_url: '/addons/vase.svg', is_active: true, sort_order: 2 },
      { id: 3, name: 'Kalp Folyo Balon', description: 'Helyumlu parlak kalp balon', price: 180, image_url: '/addons/balloon.svg', is_active: true, sort_order: 3 },
      { id: 4, name: 'Yumuşak Pelüş Ayıcık', description: '25 cm krem kurdeleli hediye pelüş', price: 490, image_url: '/addons/plush.svg', is_active: true, sort_order: 4 },
    ],
    zones: zonesRaw.map(([district, neighborhood, delivery_fee, active], idx) => ({
      id: idx + 1,
      city: 'Antalya',
      district,
      neighborhood,
      delivery_fee,
      is_active: Boolean(active),
    })),
    stems: stemsRaw.map(([name, slug, category, description, unit_price, color_code, flower_shape, image_url, sort_order], idx) => ({
      id: idx + 1,
      name,
      slug,
      category,
      description,
      unit_price,
      color_code,
      flower_shape,
      image_url,
      is_active: true,
      sort_order,
    })),
    coupons: [
      {
        id: 1,
        code: 'HOSGELDIN10',
        discountType: 'percent',
        discountValue: 10,
        minOrderAmount: 500,
        maxUses: 500,
        usedCount: 1,
        expiresAt: '2028-12-31',
        isActive: true,
        createdAt: now,
      },
      {
        id: 2,
        code: 'ANTALYA150',
        discountType: 'fixed',
        discountValue: 150,
        minOrderAmount: 1500,
        maxUses: 200,
        usedCount: 0,
        expiresAt: '2028-12-31',
        isActive: true,
        createdAt: now,
      },
    ],
    reviews: [
      {
        id: 1,
        orderId: 1,
        orderNumber: 'CC-261214-4821',
        productId: 2,
        productName: 'Pudra Şakayık & Beyaz Gül',
        customerId: 1,
        customerName: 'Elif Y.',
        rating: 5,
        comment: 'Şakayıklar sabah açılmamış taze tomurcuk halindeydi, akşamüstü tam açtı. Paketlemesi çok zarifti.',
        isApproved: true,
        createdAt: now,
      },
      {
        id: 2,
        orderId: 0,
        orderNumber: 'CC-261210-3190',
        productId: 1,
        productName: 'Kırmızı Kadife Gül Buketi',
        customerId: 0,
        customerName: 'Mert K.',
        rating: 5,
        comment: 'Konyaaltı teslimatı tam seçtiğimiz saat aralığında ulaştı. Kart notu baskısı çok kaliteliydi.',
        isApproved: true,
        createdAt: now,
      },
      {
        id: 3,
        orderId: 0,
        orderNumber: 'CC-261208-1942',
        productId: 9,
        productName: 'Mercan Şakayık & Şeftali Ranunculus',
        customerId: 0,
        customerName: 'Zeynep A.',
        rating: 5,
        comment: 'Fotoğraftakinden bile daha dolgun geldi, kokusu tüm odayı sardı.',
        isApproved: true,
        createdAt: now,
      },
    ],
    customers: [
      {
        id: 1,
        firstName: 'Elif',
        lastName: 'Yılmaz',
        phone: '0532 555 01 02',
        email: 'demo@cicekci.com',
        password: 'Demo1234!',
        createdAt: now,
      },
    ],
    addresses: [
      {
        id: 1,
        customerId: 1,
        title: 'Ev (Lara)',
        district: 'Muratpaşa',
        neighborhood: 'Fener',
        street: 'Bülent Ecevit Bulvarı',
        buildingNo: '42',
        apartmentNo: '7',
        directions: 'Park girişi karşısındaki taş bina',
        isDefault: true,
        createdAt: now,
      },
    ],
    favorites: { 1: [2, 9] },
    specialDays: [
      {
        id: 1,
        customerId: 1,
        personName: 'Annem',
        occasion: 'Doğum Günü',
        month: 5,
        day: 14,
        remindDaysBefore: 3,
        notes: 'Pudra şakayık ve beyaz gül seviyor.',
        createdAt: now,
      },
    ],
    orders: [
      {
        id: 1,
        customerId: 1,
        orderNumber: 'CC-261214-4821',
        status: 'Teslim Edildi',
        recipientType: 'other',
        senderName: 'Elif Yılmaz',
        senderPhone: '0532 555 01 02',
        recipientName: 'Selin Demir',
        recipientPhone: '0533 444 08 19',
        city: 'Antalya',
        district: 'Muratpaşa',
        neighborhood: 'Fener',
        street: 'Tekelioğlu Caddesi',
        buildingNo: '18',
        apartmentNo: '4',
        directions: 'Zil no 4',
        deliveryDate: ist.dateStr,
        deliverySlot: '09:00-12:00',
        cardNote: 'Yeni yaşın sana tıpkı bu çiçekler gibi taptaze mutluluklar getirsin!',
        isAnonymous: false,
        orderNote: '',
        couponCode: 'HOSGELDIN10',
        discountAmount: 265,
        hasReview: true,
        paymentMethod: 'iban',
        subtotal: 2650,
        deliveryFee: 0,
        total: 2385,
        createdAt: now,
        updatedAt: now,
        customerEmail: 'demo@cicekci.com',
        items: [
          {
            order_id: 1,
            product_id: 2,
            product_name: 'Pudra Şakayık & Beyaz Gül',
            product_image: '/products/bouquet-2.webp',
            item_details: 'Boyut: Standart',
            unit_price: 2650,
            quantity: 1,
          },
        ],
        addons: [],
      },
      {
        id: 2,
        customerId: 1,
        orderNumber: 'CC-261217-7304',
        status: 'Hazırlanıyor',
        recipientType: 'self',
        senderName: 'Elif Yılmaz',
        senderPhone: '0532 555 01 02',
        recipientName: 'Elif Yılmaz',
        recipientPhone: '0532 555 01 02',
        city: 'Antalya',
        district: 'Konyaaltı',
        neighborhood: 'Liman',
        street: 'Atatürk Bulvarı',
        buildingNo: '104',
        apartmentNo: '9',
        directions: 'Danışmaya bırakılabilir',
        deliveryDate: ist.dateStr,
        deliverySlot: '15:00-18:00',
        cardNote: '',
        isAnonymous: false,
        orderNote: 'Tomurcuklu seçilebilir mi?',
        couponCode: '',
        discountAmount: 0,
        hasReview: false,
        paymentMethod: 'cash_on_delivery',
        subtotal: 2230,
        deliveryFee: 50,
        total: 2280,
        createdAt: now,
        updatedAt: now,
        customerEmail: 'demo@cicekci.com',
        items: [
          {
            order_id: 2,
            product_id: 1,
            product_name: 'Kırmızı Kadife Gül Buketi',
            product_image: '/products/bouquet-1.webp',
            item_details: 'Boyut: Standart',
            unit_price: 1850,
            quantity: 1,
          },
        ],
        addons: [
          {
            order_id: 2,
            addon_id: 1,
            addon_name: 'El Yapımı Belçika Çikolatası',
            unit_price: 380,
            quantity: 1,
          },
        ],
      },
    ],
    emails: [
      {
        id: 1,
        toEmail: 'demo@cicekci.com',
        subject: 'Siparişiniz alındı (#CC-261217-7304) — Çiçekçi',
        templateKey: 'order_received',
        status: 'preview',
        errorMessage: '',
        htmlBody: '<p><strong>#CC-261217-7304</strong> numaralı siparişiniz alındı ve hazırlanıyor.</p>',
        createdAt: now,
      },
    ],
    auditLogs: [
      {
        id: 1,
        actorType: 'system',
        actorName: 'Demo Mağaza',
        action: 'demo_seeded',
        entityType: 'store',
        entityId: '1',
        detailsJson: '{"mode":"static-demo"}',
        ipAddress: '127.0.0.1',
        createdAt: now,
      },
    ],
    currentCustomerId: null,
    admin: {
      id: 1,
      name: 'Çiçekçi Yönetici',
      email: 'yonetim@cicekci.com',
      password: 'Admin1234!',
      totpEnabled: false,
      totpSecret: null,
    },
    adminAuthenticated: false,
    pendingAdminToken: null,
    pending2faSecret: null,
  }
}

function loadDb(): DemoDb {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY)
    if (raw) {
      return JSON.parse(raw) as DemoDb
    }
  } catch {
    // ignore corrupted storage and reseed
  }
  const seeded = createInitialDb()
  saveDb(seeded)
  return seeded
}

function saveDb(db: DemoDb): void {
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db))
}

export function resetDemoDatabase(): void {
  localStorage.removeItem(DEMO_DB_KEY)
  localStorage.removeItem(CART_STORAGE_KEY)
}

function hydrateProduct(db: DemoDb, p: DemoProduct): Product {
  const cats = db.categories.filter((c) => p.categoryIds.includes(c.id))
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price: p.price,
    image_url: assetUrl(p.image_url),
    color_code: p.color_code,
    is_active: p.is_active,
    sort_order: p.sort_order,
    sizeVariants: p.sizeVariants ?? [],
    categories: cats,
  }
}

function hydrateOrder(o: DemoOrder): OrderRecord {
  return {
    ...o,
    receiptImageUrl: o.receiptImageUrl ? assetUrl(o.receiptImageUrl) : undefined,
    preparedPhotoUrl: o.preparedPhotoUrl ? assetUrl(o.preparedPhotoUrl) : undefined,
    items: o.items.map((i) => ({ ...i, product_image: assetUrl(i.product_image) })),
  }
}

function getAvailability(db: DemoDb, targetDate?: string) {
  const ist = getIstanbulNow()
  const dateStr = targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : ist.dateStr
  const dow = new Date(`${dateStr}T12:00:00Z`).getUTCDay()
  const isSameDay = dateStr === ist.dateStr
  const isWorkingDay = db.settings.working_days.includes(dow)
  const cutoffPassed = ist.minutesNow >= toMinutes(db.settings.same_day_cutoff)
  const sameDayAllowed = !isSameDay || (!cutoffPassed && isWorkingDay)

  const slotCounts = new Map<string, number>()
  for (const o of db.orders) {
    if (o.deliveryDate === dateStr) {
      slotCounts.set(o.deliverySlot, (slotCounts.get(o.deliverySlot) ?? 0) + 1)
    }
  }

  const cap = Number(db.settings.slot_capacity || 0)
  const slotDetails: SlotDetail[] = db.settings.delivery_slots.map((slot) => {
    const startMin = toMinutes(slot.split('-')[0] || '09:00')
    const passedToday = isSameDay && ist.minutesNow >= startMin - 45
    const used = slotCounts.get(slot) ?? 0
    const isFull = cap > 0 && used >= cap
    const available = db.settings.orders_enabled && isWorkingDay && (!isSameDay || (sameDayAllowed && !passedToday)) && !isFull
    return {
      slot,
      available,
      remaining: cap > 0 ? Math.max(0, cap - used) : null,
      isFull,
    }
  })

  const availableSlots = slotDetails.filter((s) => s.available).map((s) => s.slot)
  let reason: string | undefined
  if (!db.settings.orders_enabled) reason = db.settings.orders_disabled_message
  else if (!isWorkingDay) reason = 'Seçilen gün mağazamız kapalıdır.'
  else if (isSameDay && cutoffPassed) reason = `Bugün için son sipariş saati (${db.settings.same_day_cutoff}) geçmiştir.`

  return {
    todayDate: ist.dateStr,
    currentTime: ist.timeStr,
    targetDate: dateStr,
    sameDayCutoff: db.settings.same_day_cutoff,
    ordersEnabled: db.settings.orders_enabled,
    isWorkingDay,
    isSameDay,
    sameDayAllowed,
    availableSlots,
    slotDetails,
    reason,
  }
}

function getTodayAvailability(db: DemoDb): TodayAvailability {
  const avail = getAvailability(db)
  return {
    date: avail.todayDate,
    time: avail.currentTime,
    sameDayAllowed: avail.sameDayAllowed,
    isWorkingDay: avail.isWorkingDay,
    availableSlots: avail.availableSlots,
    slotDetails: avail.slotDetails,
    reason: avail.reason,
  }
}

function validateCoupon(db: DemoDb, rawCode: string, subtotal: number): CouponValidationResult {
  const code = rawCode.trim().toUpperCase()
  if (!code) throw new ApiError('Kupon kodu boş olamaz.', 400)
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === code && c.isActive)
  if (!coupon) throw new ApiError('Geçersiz veya aktif olmayan kupon kodu.', 404)
  if (coupon.usedCount >= coupon.maxUses) throw new ApiError('Bu kupon kodunun kullanım limiti dolmuştur.', 400)
  if (coupon.expiresAt && coupon.expiresAt < getIstanbulNow().dateStr) {
    throw new ApiError('Bu kupon kodunun geçerlilik süresi dolmuştur.', 400)
  }
  if (subtotal < coupon.minOrderAmount) {
    throw new ApiError(`Bu kupon en az ${coupon.minOrderAmount} ₺ tutarındaki siparişlerde geçerlidir.`, 400)
  }
  const discountAmount =
    coupon.discountType === 'percent'
      ? Math.min(subtotal, Math.round((subtotal * coupon.discountValue) / 100))
      : Math.min(subtotal, coupon.discountValue)

  return {
    valid: true,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountAmount,
    description: coupon.discountType === 'percent' ? `%${coupon.discountValue} indirim` : `${coupon.discountValue} ₺ indirim`,
  }
}

function requireCustomer(db: DemoDb): DemoCustomer {
  const c = db.customers.find((x) => x.id === db.currentCustomerId)
  if (!c) throw new ApiError('Devam etmek için lütfen giriş yapın.', 401)
  return c
}

function requireAdmin(db: DemoDb) {
  if (!db.adminAuthenticated) throw new ApiError('Yönetici oturumu gerekli.', 401)
}

function stripCustomer(c: DemoCustomer): Customer {
  return { id: c.id, firstName: c.firstName, lastName: c.lastName, phone: c.phone, email: c.email, createdAt: c.createdAt }
}

function addAudit(db: DemoDb, actorType: string, actorName: string, action: string, entityType: string, entityId: string | number, details: Record<string, unknown> = {}) {
  db.auditLogs.unshift({
    id: db.nextId++,
    actorType,
    actorName,
    action,
    entityType,
    entityId: String(entityId),
    detailsJson: JSON.stringify(details),
    ipAddress: 'demo-browser',
    createdAt: new Date().toISOString(),
  })
}

export async function demoApiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = new URL(path, 'https://demo.local')
  const pathname = url.pathname
  const method = (options.method || 'GET').toUpperCase()
  const body = typeof options.body === 'string' && options.body ? (JSON.parse(options.body) as Record<string, unknown>) : {}
  const db = loadDb()
  const now = new Date().toISOString()

  // ---- PUBLIC ----
  if (method === 'GET' && pathname === '/api/storefront') {
    return {
      settings: db.settings,
      today: getTodayAvailability(db),
      banners: db.banners.filter((b) => b.is_active !== false).sort((a, b) => a.sort_order - b.sort_order).map((b) => ({ ...b, image_url: assetUrl(b.image_url) })),
      categories: db.categories.filter((c) => c.is_active !== false).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
      products: db.products.filter((p) => p.is_active).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((p) => hydrateProduct(db, p)),
      addons: db.addons.filter((a) => a.is_active !== false).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((a) => ({ ...a, image_url: assetUrl(a.image_url) })),
      zones: db.zones.filter((z) => z.is_active !== false),
      stems: db.stems.filter((s) => s.is_active !== false).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((s) => ({ ...s, image_url: assetUrl(s.image_url) })),
      reviews: db.reviews.filter((r) => r.isApproved).map((r) => ({ id: r.id, productId: r.productId, productName: r.productName, customerName: r.customerName, rating: r.rating, comment: r.comment, createdAt: r.createdAt })),
    } as T
  }

  if (method === 'GET' && pathname.startsWith('/api/products/')) {
    const slug = decodeURIComponent(pathname.replace('/api/products/', ''))
    const prod = db.products.find((p) => p.slug === slug && p.is_active)
    if (!prod) throw new ApiError('Buket bulunamadı.', 404)
    return {
      product: hydrateProduct(db, prod),
      addons: db.addons.filter((a) => a.is_active !== false).map((a) => ({ ...a, image_url: assetUrl(a.image_url) })),
      reviews: db.reviews.filter((r) => r.isApproved && (r.productId === prod.id || r.productId === 0)).map((r) => ({ id: r.id, productId: r.productId, productName: r.productName, customerName: r.customerName, rating: r.rating, comment: r.comment, createdAt: r.createdAt })),
    } as T
  }

  if (method === 'GET' && pathname === '/api/delivery-availability') {
    return getAvailability(db, url.searchParams.get('date') ?? undefined) as T
  }

  if (method === 'POST' && pathname === '/api/coupons/validate') {
    return validateCoupon(db, String(body.code ?? ''), Number(body.subtotal ?? 0)) as T
  }

  // ---- CUSTOMER AUTH ----
  if (method === 'GET' && pathname === '/api/auth/me') {
    const c = db.customers.find((x) => x.id === db.currentCustomerId)
    return { customer: c ? stripCustomer(c) : null } as T
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const c = db.customers.find((x) => x.email.toLowerCase() === email && x.password === password)
    if (!c) throw new ApiError('E-posta veya şifre hatalı.', 401)
    db.currentCustomerId = c.id
    saveDb(db)
    return { customer: stripCustomer(c) } as T
  }

  if (method === 'POST' && pathname === '/api/auth/register') {
    const email = String(body.email ?? '').trim().toLowerCase()
    if (db.customers.some((x) => x.email.toLowerCase() === email)) {
      throw new ApiError('Bu e-posta adresi zaten kayıtlı.', 409)
    }
    const next: DemoCustomer = {
      id: db.nextId++,
      firstName: String(body.firstName ?? '').trim(),
      lastName: String(body.lastName ?? '').trim(),
      phone: String(body.phone ?? '').trim(),
      email,
      password: String(body.password ?? ''),
      createdAt: now,
    }
    db.customers.push(next)
    db.currentCustomerId = next.id
    saveDb(db)
    return { customer: stripCustomer(next) } as T
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    db.currentCustomerId = null
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'PUT' && pathname === '/api/auth/profile') {
    const c = requireCustomer(db)
    c.firstName = String(body.firstName ?? c.firstName).trim()
    c.lastName = String(body.lastName ?? c.lastName).trim()
    c.phone = String(body.phone ?? c.phone).trim()
    c.email = String(body.email ?? c.email).trim().toLowerCase()
    saveDb(db)
    return { customer: stripCustomer(c) } as T
  }

  if (method === 'PUT' && pathname === '/api/auth/password') {
    const c = requireCustomer(db)
    if (String(body.currentPassword ?? '') !== c.password) throw new ApiError('Mevcut şifreniz hatalı.', 400)
    c.password = String(body.newPassword ?? '')
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/auth/favorites') {
    const c = requireCustomer(db)
    return { productIds: db.favorites[c.id] ?? [] } as T
  }

  const favMatch = /^\/api\/auth\/favorites\/(\d+)\/toggle$/.exec(pathname)
  if (method === 'POST' && favMatch) {
    const c = requireCustomer(db)
    const pid = Number(favMatch[1])
    const list = db.favorites[c.id] ?? []
    const exists = list.includes(pid)
    db.favorites[c.id] = exists ? list.filter((id) => id !== pid) : [...list, pid]
    saveDb(db)
    return { favorited: !exists, productIds: db.favorites[c.id] } as T
  }

  if (method === 'GET' && pathname === '/api/auth/addresses') {
    const c = requireCustomer(db)
    return { addresses: db.addresses.filter((a) => a.customerId === c.id) } as T
  }

  if (method === 'POST' && pathname === '/api/auth/addresses') {
    const c = requireCustomer(db)
    const isDefault = Boolean(body.isDefault)
    if (isDefault) {
      db.addresses.filter((a) => a.customerId === c.id).forEach((a) => (a.isDefault = false))
    }
    const addr = {
      id: db.nextId++,
      customerId: c.id,
      title: String(body.title ?? '').trim(),
      district: String(body.district ?? '').trim(),
      neighborhood: String(body.neighborhood ?? '').trim(),
      street: String(body.street ?? '').trim(),
      buildingNo: String(body.buildingNo ?? '').trim(),
      apartmentNo: String(body.apartmentNo ?? '').trim(),
      directions: String(body.directions ?? '').trim(),
      isDefault,
      createdAt: now,
    }
    db.addresses.push(addr)
    saveDb(db)
    return { address: addr } as T
  }

  const addrDelMatch = /^\/api\/auth\/addresses\/(\d+)$/.exec(pathname)
  if (method === 'DELETE' && addrDelMatch) {
    const c = requireCustomer(db)
    const id = Number(addrDelMatch[1])
    db.addresses = db.addresses.filter((a) => !(a.id === id && a.customerId === c.id))
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/auth/special-days') {
    const c = requireCustomer(db)
    return { specialDays: db.specialDays.filter((s) => s.customerId === c.id) } as T
  }

  if (method === 'POST' && pathname === '/api/auth/special-days') {
    const c = requireCustomer(db)
    const item = {
      id: db.nextId++,
      customerId: c.id,
      personName: String(body.personName ?? '').trim(),
      occasion: String(body.occasion ?? '').trim(),
      month: Number(body.month ?? 1),
      day: Number(body.day ?? 1),
      remindDaysBefore: Number(body.remindDaysBefore ?? 3),
      notes: String(body.notes ?? '').trim(),
      createdAt: now,
    }
    db.specialDays.push(item)
    saveDb(db)
    return { specialDay: item } as T
  }

  const sdTestMatch = /^\/api\/auth\/special-days\/(\d+)\/test-reminder$/.exec(pathname)
  if (method === 'POST' && sdTestMatch) {
    const c = requireCustomer(db)
    const id = Number(sdTestMatch[1])
    const day = db.specialDays.find((s) => s.id === id && s.customerId === c.id)
    if (!day) throw new ApiError('Kayıt bulunamadı.', 404)
    db.emails.unshift({
      id: db.nextId++,
      toEmail: c.email,
      subject: `Hatırlatma: ${day.personName} (${day.occasion})`,
      templateKey: 'special_day_reminder',
      status: 'preview',
      errorMessage: '',
      htmlBody: `<p>Merhaba ${c.firstName}, <strong>${day.personName}</strong> için <strong>${day.occasion}</strong> hatırlatması.</p>`,
      createdAt: now,
    })
    saveDb(db)
    return { ok: true } as T
  }

  const sdDelMatch = /^\/api\/auth\/special-days\/(\d+)$/.exec(pathname)
  if (method === 'DELETE' && sdDelMatch) {
    const c = requireCustomer(db)
    const id = Number(sdDelMatch[1])
    db.specialDays = db.specialDays.filter((s) => !(s.id === id && s.customerId === c.id))
    saveDb(db)
    return { ok: true } as T
  }

  // ---- ORDERS ----
  if (method === 'POST' && pathname === '/api/orders') {
    const c = requireCustomer(db)
    if (!db.settings.orders_enabled) throw new ApiError(db.settings.orders_disabled_message, 400)
    const district = String(body.district ?? '')
    const neighborhood = String(body.neighborhood ?? '')
    const zone = db.zones.find((z) => z.district === district && z.neighborhood === neighborhood && z.is_active !== false)
    if (!zone) throw new ApiError('Seçilen mahalle için aktif teslimat bulunmuyor.', 400)

    const reqItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : []
    const orderId = db.nextId++
    const orderItems: OrderRecord['items'] = []
    const orderAddons: OrderRecord['addons'] = []
    let subtotal = 0

    for (const raw of reqItems) {
      const qty = Math.max(1, Number(raw.quantity ?? 1))
      const addonIds = Array.isArray(raw.addonIds) ? (raw.addonIds as number[]) : []

      if (raw.type === 'custom_bouquet') {
        const stemsIn = Array.isArray(raw.stems) ? (raw.stems as Array<{ stemId: number; count: number }>) : []
        const wrapStyle = (String(raw.wrapStyle ?? 'kraft') as WrapStyleId)
        const ribbonStyle = (String(raw.ribbonStyle ?? 'bordo') as RibbonStyleId)
        const selected = stemsIn
          .map((s) => {
            const stem = db.stems.find((st) => st.id === s.stemId)
            return stem ? { name: stem.name, count: s.count, unitPrice: stem.unit_price, imageUrl: stem.image_url } : null
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x))
        const stemTotal = selected.reduce((sum, s) => sum + s.unitPrice * s.count, 0)
        const wrapOpt = WRAP_OPTIONS.find((w) => w.id === wrapStyle) ?? WRAP_OPTIONS[0]
        const ribbonOpt = RIBBON_OPTIONS.find((r) => r.id === ribbonStyle) ?? RIBBON_OPTIONS[0]
        const unitPrice = stemTotal + wrapOpt.price
        const totalStems = selected.reduce((sum, s) => sum + s.count, 0)
        const stemSummary = selected.map((s) => `${s.count}x ${s.name}`).join(', ')
        subtotal += unitPrice * qty
        orderItems.push({
          order_id: orderId,
          product_id: 0,
          product_name: `Özel Tasarım Buket (${totalStems} Dal)`,
          product_image: selected[0]?.imageUrl || '/products/bouquet-1.webp',
          item_details: `${stemSummary} · Sargı: ${wrapOpt.label} · Kurdele: ${ribbonOpt.label}`,
          unit_price: unitPrice,
          quantity: qty,
        })
      } else {
        const prod = db.products.find((p) => p.id === Number(raw.productId))
        if (!prod) throw new ApiError('Sepetteki ürünlerden biri bulunamadı.', 400)
        const sizeLabel = typeof raw.sizeLabel === 'string' ? raw.sizeLabel : ''
        const variant = (prod.sizeVariants ?? []).find((v) => v.label === sizeLabel)
        const unitPrice = prod.price + (variant?.priceDelta ?? 0)
        subtotal += unitPrice * qty
        orderItems.push({
          order_id: orderId,
          product_id: prod.id,
          product_name: prod.name,
          product_image: prod.image_url,
          item_details: variant ? `Boyut: ${variant.label}` : '',
          unit_price: unitPrice,
          quantity: qty,
        })
      }

      for (const aid of addonIds) {
        const addon = db.addons.find((a) => a.id === aid)
        if (addon) {
          subtotal += addon.price * qty
          orderAddons.push({ order_id: orderId, addon_id: addon.id, addon_name: addon.name, unit_price: addon.price, quantity: qty })
        }
      }
    }

    let discountAmount = 0
    let couponCode = ''
    if (typeof body.couponCode === 'string' && body.couponCode.trim()) {
      const res = validateCoupon(db, body.couponCode, subtotal)
      discountAmount = res.discountAmount
      couponCode = res.code
      const cRow = db.coupons.find((cp) => cp.code === couponCode)
      if (cRow) cRow.usedCount += 1
    }

    const ist = getIstanbulNow()
    const [yy, mm, dd] = ist.dateStr.split('-')
    const orderNumber = `CC-${yy.slice(-2)}${mm}${dd}-${Math.floor(1000 + Math.random() * 8999)}`
    const paymentMethod = body.paymentMethod === 'cash_on_delivery' ? 'cash_on_delivery' : 'iban'
    const recipientType = body.recipientType === 'self' ? 'self' : 'other'
    const total = Math.max(0, subtotal - discountAmount) + zone.delivery_fee

    if (typeof body.saveAddressTitle === 'string' && body.saveAddressTitle.trim()) {
      db.addresses.push({
        id: db.nextId++,
        customerId: c.id,
        title: body.saveAddressTitle.trim(),
        district,
        neighborhood,
        street: String(body.street ?? '').trim(),
        buildingNo: String(body.buildingNo ?? '').trim(),
        apartmentNo: String(body.apartmentNo ?? '').trim(),
        directions: String(body.directions ?? '').trim(),
        isDefault: db.addresses.filter((a) => a.customerId === c.id).length === 0,
        createdAt: now,
      })
    }

    const order: DemoOrder = {
      id: orderId,
      customerId: c.id,
      orderNumber,
      status: paymentMethod === 'iban' ? 'Ödeme Bekleniyor' : 'Yeni Sipariş',
      recipientType,
      senderName: `${c.firstName} ${c.lastName}`,
      senderPhone: c.phone,
      recipientName: recipientType === 'self' ? `${c.firstName} ${c.lastName}` : String(body.recipientName ?? '').trim(),
      recipientPhone: recipientType === 'self' ? c.phone : String(body.recipientPhone ?? '').trim(),
      city: 'Antalya',
      district,
      neighborhood,
      street: String(body.street ?? '').trim(),
      buildingNo: String(body.buildingNo ?? '').trim(),
      apartmentNo: String(body.apartmentNo ?? '').trim(),
      directions: String(body.directions ?? '').trim(),
      deliveryDate: String(body.deliveryDate ?? ist.dateStr),
      deliverySlot: String(body.deliverySlot ?? db.settings.delivery_slots[0] ?? '09:00-12:00'),
      cardNote: String(body.cardNote ?? ''),
      isAnonymous: Boolean(body.isAnonymous),
      orderNote: String(body.orderNote ?? ''),
      couponCode,
      discountAmount,
      hasReview: false,
      paymentMethod,
      subtotal,
      deliveryFee: zone.delivery_fee,
      total,
      createdAt: now,
      updatedAt: now,
      customerEmail: c.email,
      items: orderItems,
      addons: orderAddons,
    }
    db.orders.unshift(order)
    db.emails.unshift({
      id: db.nextId++,
      toEmail: c.email,
      subject: `Siparişiniz alındı (#${orderNumber}) — Çiçekçi`,
      templateKey: 'order_received',
      status: 'preview',
      errorMessage: '',
      htmlBody: `<p>Merhaba ${c.firstName}, #${orderNumber} numaralı siparişiniz alınmıştır.</p>`,
      createdAt: now,
    })
    saveDb(db)
    return { order: hydrateOrder(order) } as T
  }

  if (method === 'GET' && pathname === '/api/orders/my') {
    const c = requireCustomer(db)
    return { orders: db.orders.filter((o) => o.customerId === c.id).map(hydrateOrder) } as T
  }

  const myOrderMatch = /^\/api\/orders\/my\/([^/]+)$/.exec(pathname)
  if (method === 'GET' && myOrderMatch) {
    const c = requireCustomer(db)
    const num = decodeURIComponent(myOrderMatch[1])
    const order = db.orders.find((o) => o.orderNumber === num && o.customerId === c.id)
    if (!order) throw new ApiError('Sipariş bulunamadı.', 404)
    return { order: hydrateOrder(order) } as T
  }

  const receiptMatch = /^\/api\/orders\/my\/([^/]+)\/receipt$/.exec(pathname)
  if (method === 'POST' && receiptMatch) {
    const c = requireCustomer(db)
    const num = decodeURIComponent(receiptMatch[1])
    const order = db.orders.find((o) => o.orderNumber === num && o.customerId === c.id)
    if (!order) throw new ApiError('Sipariş bulunamadı.', 404)
    order.receiptImageUrl = String(body.imageDataUrl ?? '')
    order.updatedAt = now
    saveDb(db)
    return { receiptImageUrl: order.receiptImageUrl } as T
  }

  const reviewMatch = /^\/api\/orders\/my\/([^/]+)\/review$/.exec(pathname)
  if (method === 'POST' && reviewMatch) {
    const c = requireCustomer(db)
    const num = decodeURIComponent(reviewMatch[1])
    const order = db.orders.find((o) => o.orderNumber === num && o.customerId === c.id)
    if (!order) throw new ApiError('Sipariş bulunamadı.', 404)
    order.hasReview = true
    const firstItem = order.items[0]
    db.reviews.unshift({
      id: db.nextId++,
      orderId: order.id,
      orderNumber: order.orderNumber,
      productId: firstItem?.product_id ?? 0,
      productName: firstItem?.product_name ?? 'Buket',
      customerId: c.id,
      customerName: `${c.firstName} ${c.lastName.slice(0, 1)}.`,
      rating: Number(body.rating ?? 5),
      comment: String(body.comment ?? '').trim(),
      isApproved: false,
      createdAt: now,
    })
    saveDb(db)
    return { ok: true } as T
  }

  // ---- ADMIN AUTH ----
  if (method === 'GET' && pathname === '/api/admin/auth/status') {
    return {
      setupRequired: false,
      authenticated: db.adminAuthenticated,
      admin: db.adminAuthenticated
        ? { id: db.admin.id, name: db.admin.name, email: db.admin.email, totpEnabled: db.admin.totpEnabled }
        : null,
    } as T
  }

  if (method === 'POST' && pathname === '/api/admin/auth/login') {
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    if (email !== db.admin.email.toLowerCase() || password !== db.admin.password) {
      throw new ApiError('Yönetici e-posta veya şifresi hatalı.', 401)
    }
    if (db.admin.totpEnabled) {
      db.pendingAdminToken = `demo-2fa-${Date.now()}`
      saveDb(db)
      return { requiresTwoFactor: true, pendingToken: db.pendingAdminToken } as T
    }
    db.adminAuthenticated = true
    addAudit(db, 'admin', db.admin.name, 'admin_login', 'auth', db.admin.id)
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'POST' && pathname === '/api/admin/auth/login-2fa') {
    if (!db.pendingAdminToken || String(body.pendingToken ?? '') !== db.pendingAdminToken) {
      throw new ApiError('Doğrulama oturumu geçersiz.', 401)
    }
    if (!/^\d{6}$/.test(String(body.code ?? ''))) {
      throw new ApiError('Lütfen 6 haneli bir kod girin.', 400)
    }
    db.pendingAdminToken = null
    db.adminAuthenticated = true
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'POST' && pathname === '/api/admin/auth/logout') {
    db.adminAuthenticated = false
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'POST' && pathname === '/api/admin/auth/2fa/setup') {
    requireAdmin(db)
    const secretBase32 = 'JBSWY3DPEHPK3PXP'
    db.pending2faSecret = secretBase32
    saveDb(db)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180"><rect width="180" height="180" fill="#fff"/><rect x="16" y="16" width="48" height="48" fill="#1F3B2E"/><rect x="26" y="26" width="28" height="28" fill="#fff"/><rect x="34" y="34" width="12" height="12" fill="#1F3B2E"/><rect x="116" y="16" width="48" height="48" fill="#1F3B2E"/><rect x="126" y="26" width="28" height="28" fill="#fff"/><rect x="134" y="34" width="12" height="12" fill="#1F3B2E"/><rect x="16" y="116" width="48" height="48" fill="#1F3B2E"/><rect x="26" y="126" width="28" height="28" fill="#fff"/><rect x="34" y="134" width="12" height="12" fill="#1F3B2E"/><text x="90" y="96" font-family="monospace" font-size="11" text-anchor="middle" fill="#1F3B2E">DEMO 2FA</text></svg>`
    return {
      qrDataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
      secretBase32,
      setupToken: 'demo-setup-token',
    } as T
  }

  if (method === 'POST' && pathname === '/api/admin/auth/2fa/verify') {
    requireAdmin(db)
    if (!/^\d{6}$/.test(String(body.code ?? ''))) {
      throw new ApiError('6 haneli doğrulama kodunu girin.', 400)
    }
    db.admin.totpEnabled = true
    db.admin.totpSecret = db.pending2faSecret || 'JBSWY3DPEHPK3PXP'
    db.pending2faSecret = null
    addAudit(db, 'admin', db.admin.name, '2fa_enabled', 'admin', db.admin.id)
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'POST' && pathname === '/api/admin/auth/2fa/disable') {
    requireAdmin(db)
    if (String(body.password ?? '') !== db.admin.password) {
      throw new ApiError('Mevcut şifreniz hatalı.', 400)
    }
    db.admin.totpEnabled = false
    db.admin.totpSecret = null
    addAudit(db, 'admin', db.admin.name, '2fa_disabled', 'admin', db.admin.id)
    saveDb(db)
    return { ok: true } as T
  }

  // ---- ADMIN OPERATIONS ----
  if (method === 'GET' && pathname === '/api/admin/dashboard') {
    requireAdmin(db)
    const ist = getIstanbulNow()
    const todayOrders = db.orders.filter((o) => o.createdAt.slice(0, 10) === ist.dateStr || o.deliveryDate === ist.dateStr)
    const todayDeliveries = db.orders.filter((o) => o.deliveryDate === ist.dateStr)
    const monthPrefix = ist.dateStr.slice(0, 7)
    const monthOrders = db.orders.filter((o) => o.createdAt.slice(0, 7) === monthPrefix || o.deliveryDate.slice(0, 7) === monthPrefix)

    const last7Days: Array<{ date: string; label: string; revenue: number; count: number }> = []
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(`${ist.dateStr}T12:00:00Z`)
      d.setUTCDate(d.getUTCDate() - offset)
      const ds = d.toISOString().slice(0, 10)
      const dayOrders = db.orders.filter((o) => o.deliveryDate === ds)
      last7Days.push({
        date: ds,
        label: new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short' }).format(d),
        revenue: dayOrders.reduce((s, o) => s + o.total, 0),
        count: dayOrders.length,
      })
    }

    const todaySchedule = db.settings.delivery_slots.map((slot) => ({
      slot,
      orders: todayDeliveries.filter((o) => o.deliverySlot === slot).map(hydrateOrder),
    }))

    return {
      todayDate: ist.dateStr,
      kpis: {
        todayOrdersCount: todayOrders.length,
        todayRevenue: todayOrders.reduce((s, o) => s + o.total, 0),
        monthRevenue: monthOrders.reduce((s, o) => s + o.total, 0),
        monthOrdersCount: monthOrders.length,
        pendingPaymentsCount: db.orders.filter((o) => o.status === 'Ödeme Bekleniyor').length,
        pendingReviewsCount: db.reviews.filter((r) => !r.isApproved).length,
        todayDeliveriesCount: todayDeliveries.length,
      },
      last7Days,
      todaySchedule,
    } as T
  }

  if (method === 'GET' && pathname === '/api/admin/orders') {
    requireAdmin(db)
    const status = url.searchParams.get('status') || ''
    const q = (url.searchParams.get('q') || '').trim().toLowerCase()
    const filtered = db.orders.filter((o) => {
      if (status && o.status !== status) return false
      if (q) {
        const hay = `${o.orderNumber} ${o.senderName} ${o.recipientName} ${o.district} ${o.neighborhood}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    return { orders: filtered.map(hydrateOrder) } as T
  }

  const orderStatusMatch = /^\/api\/admin\/orders\/(\d+)\/status$/.exec(pathname)
  if (method === 'PATCH' && orderStatusMatch) {
    requireAdmin(db)
    const id = Number(orderStatusMatch[1])
    const order = db.orders.find((o) => o.id === id)
    if (!order) throw new ApiError('Sipariş bulunamadı.', 404)
    const nextStatus = String(body.status ?? order.status) as OrderStatus
    order.status = nextStatus
    order.updatedAt = now
    db.emails.unshift({
      id: db.nextId++,
      toEmail: order.customerEmail || 'demo@cicekci.com',
      subject: `Sipariş durumu güncellendi (#${order.orderNumber}): ${nextStatus} — Çiçekçi`,
      templateKey: 'status_update',
      status: 'preview',
      errorMessage: '',
      htmlBody: `<p>#${order.orderNumber} numaralı siparişinizin durumu <strong>${nextStatus}</strong> olarak güncellendi.</p>`,
      createdAt: now,
    })
    addAudit(db, 'admin', db.admin.name, 'order_status_updated', 'order', id, { status: nextStatus })
    saveDb(db)
    return { ok: true, status: nextStatus, emailsTriggered: 1 } as T
  }

  const preparedPhotoMatch = /^\/api\/admin\/orders\/(\d+)\/prepared-photo$/.exec(pathname)
  if (method === 'POST' && preparedPhotoMatch) {
    requireAdmin(db)
    const id = Number(preparedPhotoMatch[1])
    const order = db.orders.find((o) => o.id === id)
    if (!order) throw new ApiError('Sipariş bulunamadı.', 404)
    order.preparedPhotoUrl = String(body.imageDataUrl ?? '')
    order.updatedAt = now
    saveDb(db)
    return { preparedPhotoUrl: order.preparedPhotoUrl } as T
  }

  if (method === 'GET' && pathname === '/api/admin/products') {
    requireAdmin(db)
    return {
      products: db.products.map((p) => ({ ...p, image_url: assetUrl(p.image_url) })),
      categories: db.categories,
    } as T
  }

  if (method === 'POST' && pathname === '/api/admin/products') {
    requireAdmin(db)
    const prodName = String(body.name ?? '').trim()
    const created: DemoProduct = {
      id: db.nextId++,
      name: prodName,
      slug: `${slugifyTr(prodName) || 'buket'}-${Date.now().toString().slice(-4)}`,
      description: String(body.description ?? '').trim(),
      price: Number(body.price ?? 0),
      image_url: String(body.imageDataUrl || body.imageUrl || '/products/bouquet-1.webp'),
      color_code: String(body.colorCode ?? '#5B1220'),
      is_active: Boolean(body.isActive ?? true),
      sort_order: Number(body.sortOrder ?? db.products.length + 1),
      categoryIds: Array.isArray(body.categoryIds) ? (body.categoryIds as number[]) : [],
      sizeVariants: Array.isArray(body.sizeVariants) ? (body.sizeVariants as ProductSizeVariant[]) : [],
    }
    db.products.push(created)
    addAudit(db, 'admin', db.admin.name, 'product_created', 'product', created.id, { name: created.name })
    saveDb(db)
    return { product: created } as T
  }

  const prodEditMatch = /^\/api\/admin\/products\/(\d+)$/.exec(pathname)
  if (method === 'PUT' && prodEditMatch) {
    requireAdmin(db)
    const id = Number(prodEditMatch[1])
    const prod = db.products.find((p) => p.id === id)
    if (!prod) throw new ApiError('Ürün bulunamadı.', 404)
    prod.name = String(body.name ?? prod.name).trim()
    prod.description = String(body.description ?? prod.description).trim()
    prod.price = Number(body.price ?? prod.price)
    prod.image_url = String(body.imageDataUrl || body.imageUrl || prod.image_url)
    prod.color_code = String(body.colorCode ?? prod.color_code)
    prod.is_active = Boolean(body.isActive ?? prod.is_active)
    prod.sort_order = Number(body.sortOrder ?? prod.sort_order)
    prod.categoryIds = Array.isArray(body.categoryIds) ? (body.categoryIds as number[]) : prod.categoryIds
    prod.sizeVariants = Array.isArray(body.sizeVariants) ? (body.sizeVariants as ProductSizeVariant[]) : prod.sizeVariants
    saveDb(db)
    return { product: prod } as T
  }

  const prodToggleMatch = /^\/api\/admin\/products\/(\d+)\/toggle$/.exec(pathname)
  if (method === 'PATCH' && prodToggleMatch) {
    requireAdmin(db)
    const prod = db.products.find((p) => p.id === Number(prodToggleMatch[1]))
    if (!prod) throw new ApiError('Ürün bulunamadı.', 404)
    prod.is_active = !prod.is_active
    saveDb(db)
    return { isActive: prod.is_active } as T
  }

  if (method === 'DELETE' && prodEditMatch) {
    requireAdmin(db)
    db.products = db.products.filter((p) => p.id !== Number(prodEditMatch[1]))
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'POST' && pathname === '/api/admin/categories') {
    requireAdmin(db)
    const catName = String(body.name ?? '').trim()
    const created: Category = {
      id: db.nextId++,
      name: catName,
      slug: `${slugifyTr(catName) || 'kategori'}-${Date.now().toString().slice(-3)}`,
      sort_order: Number(body.sortOrder ?? db.categories.length + 1),
      is_active: true,
    }
    db.categories.push(created)
    saveDb(db)
    return { category: created } as T
  }

  const catDelMatch = /^\/api\/admin\/categories\/(\d+)$/.exec(pathname)
  if (method === 'DELETE' && catDelMatch) {
    requireAdmin(db)
    const id = Number(catDelMatch[1])
    db.categories = db.categories.filter((c) => c.id !== id)
    db.products.forEach((p) => {
      p.categoryIds = p.categoryIds.filter((cid) => cid !== id)
    })
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/admin/stems') {
    requireAdmin(db)
    return { stems: db.stems.map((s) => ({ ...s, image_url: assetUrl(s.image_url) })) } as T
  }

  if (method === 'POST' && pathname === '/api/admin/stems') {
    requireAdmin(db)
    const stemName = String(body.name ?? '').trim()
    const created: FlowerStem = {
      id: db.nextId++,
      name: stemName,
      slug: `${slugifyTr(stemName) || 'dal'}-${Date.now().toString().slice(-3)}`,
      category: (String(body.category ?? 'Ana Çiçek') as FlowerStem['category']),
      description: String(body.description ?? '').trim(),
      unit_price: Number(body.unitPrice ?? 100),
      color_code: String(body.colorCode ?? '#8B1E2E'),
      flower_shape: (String(body.flowerShape ?? 'rose') as FlowerShape),
      image_url: String(body.imageDataUrl || body.imageUrl || '/products/bouquet-1.webp'),
      is_active: Boolean(body.isActive ?? true),
      sort_order: Number(body.sortOrder ?? db.stems.length + 1),
    }
    db.stems.push(created)
    saveDb(db)
    return { stem: created } as T
  }

  const stemEditMatch = /^\/api\/admin\/stems\/(\d+)$/.exec(pathname)
  if (method === 'PUT' && stemEditMatch) {
    requireAdmin(db)
    const stem = db.stems.find((s) => s.id === Number(stemEditMatch[1]))
    if (!stem) throw new ApiError('Çiçek dalı bulunamadı.', 404)
    stem.name = String(body.name ?? stem.name).trim()
    stem.category = (String(body.category ?? stem.category) as FlowerStem['category'])
    stem.description = String(body.description ?? stem.description).trim()
    stem.unit_price = Number(body.unitPrice ?? stem.unit_price)
    stem.color_code = String(body.colorCode ?? stem.color_code)
    stem.flower_shape = (String(body.flowerShape ?? stem.flower_shape) as FlowerShape)
    stem.image_url = String(body.imageDataUrl || body.imageUrl || stem.image_url)
    stem.is_active = Boolean(body.isActive ?? stem.is_active)
    saveDb(db)
    return { stem } as T
  }

  const stemToggleMatch = /^\/api\/admin\/stems\/(\d+)\/toggle$/.exec(pathname)
  if (method === 'PATCH' && stemToggleMatch) {
    requireAdmin(db)
    const stem = db.stems.find((s) => s.id === Number(stemToggleMatch[1]))
    if (!stem) throw new ApiError('Çiçek dalı bulunamadı.', 404)
    stem.is_active = !stem.is_active
    saveDb(db)
    return { isActive: Boolean(stem.is_active) } as T
  }

  if (method === 'DELETE' && stemEditMatch) {
    requireAdmin(db)
    db.stems = db.stems.filter((s) => s.id !== Number(stemEditMatch[1]))
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/admin/addons') {
    requireAdmin(db)
    return { addons: db.addons.map((a) => ({ ...a, image_url: assetUrl(a.image_url) })) } as T
  }

  if (method === 'POST' && pathname === '/api/admin/addons') {
    requireAdmin(db)
    const created: Addon = {
      id: db.nextId++,
      name: String(body.name ?? '').trim(),
      description: String(body.description ?? '').trim(),
      price: Number(body.price ?? 0),
      image_url: String(body.imageDataUrl || body.imageUrl || '/addons/chocolate.svg'),
      is_active: Boolean(body.isActive ?? true),
      sort_order: Number(body.sortOrder ?? db.addons.length + 1),
    }
    db.addons.push(created)
    saveDb(db)
    return { addon: created } as T
  }

  const addonMatch = /^\/api\/admin\/addons\/(\d+)$/.exec(pathname)
  if (method === 'PUT' && addonMatch) {
    requireAdmin(db)
    const addon = db.addons.find((a) => a.id === Number(addonMatch[1]))
    if (!addon) throw new ApiError('Ek ürün bulunamadı.', 404)
    addon.name = String(body.name ?? addon.name).trim()
    addon.description = String(body.description ?? addon.description).trim()
    addon.price = Number(body.price ?? addon.price)
    addon.image_url = String(body.imageDataUrl || body.imageUrl || addon.image_url)
    addon.is_active = Boolean(body.isActive ?? addon.is_active)
    saveDb(db)
    return { addon } as T
  }

  if (method === 'DELETE' && addonMatch) {
    requireAdmin(db)
    db.addons = db.addons.filter((a) => a.id !== Number(addonMatch[1]))
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/admin/zones') {
    requireAdmin(db)
    return { zones: db.zones } as T
  }

  if (method === 'POST' && pathname === '/api/admin/zones') {
    requireAdmin(db)
    const created: DeliveryZone = {
      id: db.nextId++,
      city: 'Antalya',
      district: String(body.district ?? '').trim(),
      neighborhood: String(body.neighborhood ?? '').trim(),
      delivery_fee: Math.max(0, Number(body.deliveryFee ?? 0)),
      is_active: Boolean(body.isActive ?? true),
    }
    db.zones.push(created)
    saveDb(db)
    return { zone: created } as T
  }

  const zoneMatch = /^\/api\/admin\/zones\/(\d+)$/.exec(pathname)
  if (method === 'PATCH' && zoneMatch) {
    requireAdmin(db)
    const z = db.zones.find((item) => item.id === Number(zoneMatch[1]))
    if (!z) throw new ApiError('Bölge bulunamadı.', 404)
    if (typeof body.isActive === 'boolean') z.is_active = body.isActive
    if (typeof body.deliveryFee === 'number') z.delivery_fee = Math.max(0, body.deliveryFee)
    saveDb(db)
    return { zone: z } as T
  }

  if (method === 'GET' && pathname === '/api/admin/coupons') {
    requireAdmin(db)
    return { coupons: db.coupons } as T
  }

  if (method === 'POST' && pathname === '/api/admin/coupons') {
    requireAdmin(db)
    const created: DemoCoupon = {
      id: db.nextId++,
      code: String(body.code ?? '').trim().toUpperCase(),
      discountType: body.discountType === 'fixed' ? 'fixed' : 'percent',
      discountValue: Number(body.discountValue ?? 10),
      minOrderAmount: Number(body.minOrderAmount ?? 0),
      maxUses: Number(body.maxUses ?? 100),
      usedCount: 0,
      expiresAt: String(body.expiresAt ?? ''),
      isActive: true,
      createdAt: now,
    }
    db.coupons.unshift(created)
    saveDb(db)
    return { coupon: created } as T
  }

  const couponToggleMatch = /^\/api\/admin\/coupons\/(\d+)\/toggle$/.exec(pathname)
  if (method === 'PATCH' && couponToggleMatch) {
    requireAdmin(db)
    const c = db.coupons.find((cp) => cp.id === Number(couponToggleMatch[1]))
    if (!c) throw new ApiError('Kupon bulunamadı.', 404)
    c.isActive = !c.isActive
    saveDb(db)
    return { isActive: c.isActive } as T
  }

  const couponDelMatch = /^\/api\/admin\/coupons\/(\d+)$/.exec(pathname)
  if (method === 'DELETE' && couponDelMatch) {
    requireAdmin(db)
    db.coupons = db.coupons.filter((cp) => cp.id !== Number(couponDelMatch[1]))
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/admin/reviews') {
    requireAdmin(db)
    return { reviews: db.reviews } as T
  }

  const reviewApproveMatch = /^\/api\/admin\/reviews\/(\d+)\/approve$/.exec(pathname)
  if (method === 'PATCH' && reviewApproveMatch) {
    requireAdmin(db)
    const r = db.reviews.find((rev) => rev.id === Number(reviewApproveMatch[1]))
    if (!r) throw new ApiError('Yorum bulunamadı.', 404)
    r.isApproved = !r.isApproved
    saveDb(db)
    return { isApproved: r.isApproved } as T
  }

  const reviewDelMatch = /^\/api\/admin\/reviews\/(\d+)$/.exec(pathname)
  if (method === 'DELETE' && reviewDelMatch) {
    requireAdmin(db)
    db.reviews = db.reviews.filter((rev) => rev.id !== Number(reviewDelMatch[1]))
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/admin/settings') {
    requireAdmin(db)
    return {
      settings: db.settings,
      banners: db.banners.map((b) => ({ ...b, image_url: assetUrl(b.image_url) })),
    } as T
  }

  if (method === 'PUT' && pathname === '/api/admin/settings') {
    requireAdmin(db)
    db.settings = {
      ...db.settings,
      store_name: String(body.storeName ?? db.settings.store_name),
      phone: String(body.phone ?? db.settings.phone),
      whatsapp: String(body.whatsapp ?? db.settings.whatsapp),
      open_time: String(body.openTime ?? db.settings.open_time),
      close_time: String(body.closeTime ?? db.settings.close_time),
      working_days: Array.isArray(body.workingDays) ? (body.workingDays as number[]) : db.settings.working_days,
      same_day_cutoff: String(body.sameDayCutoff ?? db.settings.same_day_cutoff),
      delivery_slots: Array.isArray(body.deliverySlots) ? (body.deliverySlots as string[]) : db.settings.delivery_slots,
      slot_capacity: Number(body.slotCapacity ?? db.settings.slot_capacity),
      iban: String(body.iban ?? db.settings.iban),
      bank_name: String(body.bankName ?? db.settings.bank_name),
      account_holder: String(body.accountHolder ?? db.settings.account_holder),
      orders_enabled: typeof body.ordersEnabled === 'boolean' ? body.ordersEnabled : db.settings.orders_enabled,
      orders_disabled_message: String(body.ordersDisabledMessage ?? db.settings.orders_disabled_message),
      updated_at: now,
    }
    saveDb(db)
    return { settings: db.settings } as T
  }

  if (method === 'POST' && pathname === '/api/admin/banners') {
    requireAdmin(db)
    const banner: Banner = {
      id: db.nextId++,
      image_url: String(body.imageDataUrl ?? ''),
      alt_text: String(body.altText ?? 'Özel gün kampanya görseli'),
      sort_order: Number(body.sortOrder ?? db.banners.length + 1),
      is_active: true,
    }
    db.banners.push(banner)
    saveDb(db)
    return { banner } as T
  }

  const bannerToggleMatch = /^\/api\/admin\/banners\/(\d+)\/toggle$/.exec(pathname)
  if (method === 'PATCH' && bannerToggleMatch) {
    requireAdmin(db)
    const b = db.banners.find((item) => item.id === Number(bannerToggleMatch[1]))
    if (!b) throw new ApiError('Banner bulunamadı.', 404)
    b.is_active = !b.is_active
    saveDb(db)
    return { isActive: Boolean(b.is_active) } as T
  }

  const bannerDelMatch = /^\/api\/admin\/banners\/(\d+)$/.exec(pathname)
  if (method === 'DELETE' && bannerDelMatch) {
    requireAdmin(db)
    db.banners = db.banners.filter((item) => item.id !== Number(bannerDelMatch[1]))
    saveDb(db)
    return { ok: true } as T
  }

  if (method === 'GET' && pathname === '/api/admin/emails') {
    requireAdmin(db)
    return { smtpConfigured: false, emails: db.emails } as T
  }

  const emailDetailMatch = /^\/api\/admin\/emails\/(\d+)$/.exec(pathname)
  if (method === 'GET' && emailDetailMatch) {
    requireAdmin(db)
    const email = db.emails.find((e) => e.id === Number(emailDetailMatch[1]))
    if (!email) throw new ApiError('E-posta kaydı bulunamadı.', 404)
    return { email } as T
  }

  if (method === 'GET' && pathname === '/api/admin/audit-logs') {
    requireAdmin(db)
    return { logs: db.auditLogs } as T
  }

  throw new ApiError(`Demo modunda desteklenmeyen işlem: ${method} ${pathname}`, 404)
}
