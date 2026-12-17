import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../lib/api'
import { assetUrl } from '../lib/assets'
import type {
  CartItem,
  Customer,
  CustomBouquetStemSelection,
  Product,
  ProductSizeVariant,
  RibbonStyleId,
  StorefrontPayload,
  TransitionOriginRect,
  WrapStyleId,
} from '../types'
import { RIBBON_OPTIONS, WRAP_OPTIONS } from '../lib/bouquetConfig'

interface ToastMessage {
  id: number
  text: string
  type: 'success' | 'error' | 'info'
}

interface StoreContextValue {
  storefront: StorefrontPayload | null
  storeLoading: boolean
  storeError: string | null
  refreshStorefront: () => Promise<void>
  customer: Customer | null
  customerLoading: boolean
  refreshCustomer: () => Promise<void>
  setCustomer: React.Dispatch<React.SetStateAction<Customer | null>>
  cart: CartItem[]
  cartOpen: boolean
  setCartOpen: React.Dispatch<React.SetStateAction<boolean>>
  addToCart: (
    product: Product,
    addonIds: number[],
    quantity?: number,
    sizeVariant?: ProductSizeVariant
  ) => void
  addCustomBouquetToCart: (params: {
    stems: CustomBouquetStemSelection[]
    wrapStyle: WrapStyleId
    ribbonStyle: RibbonStyleId
    addonIds: number[]
  }) => void
  updateCartQuantity: (key: string, quantity: number) => void
  toggleCartAddon: (key: string, addonId: number) => void
  removeCartItem: (key: string) => void
  clearCart: () => void
  cartCount: number
  cartSubtotal: number
  favoriteIds: number[]
  toggleFavorite: (productId: number) => Promise<void>
  transitionRect: TransitionOriginRect | null
  setTransitionRect: React.Dispatch<React.SetStateAction<TransitionOriginRect | null>>
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void
}

const CART_STORAGE_KEY = 'cicekci_cart_v1'

const StoreContext = createContext<StoreContextValue | null>(null)

function makeCartKey(productId: number, addonIds: number[], sizeLabel = ''): string {
  const sorted = [...new Set(addonIds)].sort((a, b) => a - b)
  return `${productId}:${sizeLabel}:${sorted.join(',')}`
}

function makeCustomCartKey(
  stems: CustomBouquetStemSelection[],
  wrapStyle: WrapStyleId,
  ribbonStyle: RibbonStyleId,
  addonIds: number[]
): string {
  const stemSig = [...stems]
    .sort((a, b) => a.stemId - b.stemId)
    .map((s) => `${s.stemId}x${s.count}`)
    .join('+')
  const sortedAddons = [...new Set(addonIds)].sort((a, b) => a - b).join(',')
  return `custom:${stemSig}:${wrapStyle}:${ribbonStyle}:${sortedAddons}`
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [storefront, setStorefront] = useState<StorefrontPayload | null>(null)
  const [storeLoading, setStoreLoading] = useState(true)
  const [storeError, setStoreError] = useState<string | null>(null)

  const [customer, setCustomer] = useState<Customer | null>(null)
  const [customerLoading, setCustomerLoading] = useState(true)

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY)
      return raw ? (JSON.parse(raw) as CartItem[]) : []
    } catch {
      return []
    }
  })
  const [cartOpen, setCartOpen] = useState(false)
  const [favoriteIds, setFavoriteIds] = useState<number[]>([])
  const [transitionRect, setTransitionRect] = useState<TransitionOriginRect | null>(null)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev, { id, text, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3600)
  }, [])

  const refreshStorefront = useCallback(async () => {
    setStoreLoading(true)
    setStoreError(null)
    try {
      const data = await apiRequest<StorefrontPayload>('/api/storefront')
      setStorefront(data)
    } catch (err) {
      setStoreError(err instanceof Error ? err.message : 'Mağaza bilgileri yüklenemedi.')
    } finally {
      setStoreLoading(false)
    }
  }, [])

  const refreshCustomer = useCallback(async () => {
    setCustomerLoading(true)
    try {
      const res = await apiRequest<{ customer: Customer | null }>('/api/auth/me')
      setCustomer(res.customer)
    } catch {
      setCustomer(null)
    } finally {
      setCustomerLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshStorefront()
    void refreshCustomer()
  }, [refreshStorefront, refreshCustomer])

  useEffect(() => {
    if (!customer) {
      setFavoriteIds([])
      return
    }
    apiRequest<{ productIds: number[] }>('/api/auth/favorites')
      .then((res) => setFavoriteIds(res.productIds))
      .catch(() => setFavoriteIds([]))
  }, [customer])

  const toggleFavorite = useCallback(
    async (productId: number) => {
      if (!customer) {
        showToast('Favorilerinize eklemek için lütfen giriş yapın.', 'info')
        return
      }
      try {
        const res = await apiRequest<{ favorited: boolean; productIds: number[] }>(
          `/api/auth/favorites/${productId}/toggle`,
          { method: 'POST' }
        )
        setFavoriteIds(res.productIds)
        showToast(res.favorited ? 'Buket favorilerinize eklendi.' : 'Favorilerinizden çıkarıldı.', 'info')
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'İşlem yapılamadı.', 'error')
      }
    },
    [customer, showToast]
  )

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // ignore quota error
    }
  }, [cart])

  const addToCart = useCallback(
    (product: Product, addonIds: number[], quantity = 1, sizeVariant?: ProductSizeVariant) => {
      const sortedAddons = [...new Set(addonIds)].sort((a, b) => a - b)
      const sizeLabel = sizeVariant?.label ?? ''
      const unitPrice = product.price + (sizeVariant?.priceDelta ?? 0)
      const key = makeCartKey(product.id, sortedAddons, sizeLabel)
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = { ...next[idx], quantity: Math.min(20, next[idx].quantity + quantity) }
          return next
        }
        return [
          ...prev,
          {
            key,
            itemType: 'product',
            productId: product.id,
            sizeLabel: sizeLabel || undefined,
            slug: product.slug,
            name: product.name,
            imageUrl: product.image_url,
            unitPrice,
            colorCode: product.color_code,
            quantity,
            addonIds: sortedAddons,
          },
        ]
      })
      showToast(`${product.name} sepete eklendi.`)
      setCartOpen(true)
    },
    [showToast]
  )

  const addCustomBouquetToCart = useCallback(
    (params: {
      stems: CustomBouquetStemSelection[]
      wrapStyle: WrapStyleId
      ribbonStyle: RibbonStyleId
      addonIds: number[]
    }) => {
      const sortedAddons = [...new Set(params.addonIds)].sort((a, b) => a - b)
      const wrap = WRAP_OPTIONS.find((w) => w.id === params.wrapStyle) ?? WRAP_OPTIONS[0]
      const ribbon = RIBBON_OPTIONS.find((r) => r.id === params.ribbonStyle) ?? RIBBON_OPTIONS[0]
      const totalStems = params.stems.reduce((s, st) => s + st.count, 0)
      const stemsCost = params.stems.reduce((s, st) => s + st.unitPrice * st.count, 0)
      const unitPrice = stemsCost + wrap.price

      const dominant = [...params.stems].sort((a, b) => b.count - a.count)[0]
      const details = `${params.stems.map((s) => `${s.count}× ${s.name}`).join(', ')} · ${wrap.label} · ${ribbon.label}`
      const key = makeCustomCartKey(params.stems, params.wrapStyle, params.ribbonStyle, sortedAddons)

      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = { ...next[idx], quantity: Math.min(20, next[idx].quantity + 1) }
          return next
        }
        return [
          ...prev,
          {
            key,
            itemType: 'custom_bouquet',
            productId: 0,
            slug: 'ozel-tasarim',
            name: `Özel Tasarım Buket (${totalStems} Dal)`,
            imageUrl: dominant?.imageUrl || assetUrl('/products/bouquet-1.webp'),
            unitPrice,
            colorCode: dominant?.colorCode || '#E8C4CC',
            quantity: 1,
            addonIds: sortedAddons,
            customStems: params.stems,
            wrapStyle: params.wrapStyle,
            ribbonStyle: params.ribbonStyle,
            customDetails: details,
          },
        ]
      })

      showToast('Özel tasarım buketiniz sepete eklendi.')
      setCartOpen(true)
    },
    [showToast]
  )

  const updateCartQuantity = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key))
      return
    }
    setCart((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(20, quantity) } : i))
    )
  }, [])

  const toggleCartAddon = useCallback((key: string, addonId: number) => {
    setCart((prev) => {
      const target = prev.find((i) => i.key === key)
      if (!target) return prev
      const has = target.addonIds.includes(addonId)
      const nextAddons = has
        ? target.addonIds.filter((id) => id !== addonId)
        : [...target.addonIds, addonId].sort((a, b) => a - b)
      const nextKey =
        target.itemType === 'custom_bouquet' && target.customStems && target.wrapStyle && target.ribbonStyle
          ? makeCustomCartKey(target.customStems, target.wrapStyle, target.ribbonStyle, nextAddons)
          : makeCartKey(target.productId, nextAddons, target.sizeLabel ?? '')
      const withoutTarget = prev.filter((i) => i.key !== key)
      const existingSame = withoutTarget.find((i) => i.key === nextKey)
      if (existingSame) {
        return withoutTarget.map((i) =>
          i.key === nextKey ? { ...i, quantity: Math.min(20, i.quantity + target.quantity) } : i
        )
      }
      return [...withoutTarget, { ...target, key: nextKey, addonIds: nextAddons }]
    })
  }, [])

  const removeCartItem = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key))
  }, [])

  const clearCart = useCallback(() => {
    setCart([])
  }, [])

  const addonPriceMap = useMemo(() => {
    const m = new Map<number, number>()
    for (const a of storefront?.addons ?? []) {
      m.set(a.id, a.price)
    }
    return m
  }, [storefront?.addons])

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart])

  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const addonsUnit = item.addonIds.reduce((aSum, id) => aSum + (addonPriceMap.get(id) ?? 0), 0)
      return sum + (item.unitPrice + addonsUnit) * item.quantity
    }, 0)
  }, [cart, addonPriceMap])

  return (
    <StoreContext.Provider
      value={{
        storefront,
        storeLoading,
        storeError,
        refreshStorefront,
        customer,
        customerLoading,
        refreshCustomer,
        setCustomer,
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        addCustomBouquetToCart,
        updateCartQuantity,
        toggleCartAddon,
        removeCartItem,
        clearCart,
        cartCount,
        cartSubtotal,
        favoriteIds,
        toggleFavorite,
        transitionRect,
        setTransitionRect,
        showToast,
      }}
    >
      {children}
      {/* Toast stack positioned top-right on desktop and top-center on mobile so it never covers bottom bars or drawer buttons */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[90] flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-lg border backdrop-blur-md transition-all ${
              t.type === 'error'
                ? 'bg-red-950/95 text-red-50 border-red-800'
                : t.type === 'info'
                ? 'bg-stone-900/95 text-stone-50 border-stone-700'
                : 'bg-[#1F3B2E] text-[#FAF8F5] border-[#2C5240]'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  )
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore StoreProvider içinde kullanılmalıdır.')
  return ctx
}
