import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Heart, Plus, ShoppingBag, Sparkles, Star } from 'lucide-react'
import { CartDrawer } from '../components/CartDrawer'
import { PetalCanvas } from '../components/PetalCanvas'
import { useStore } from '../context/StoreContext'
import { apiRequest } from '../lib/api'
import { getContrastTheme } from '../lib/color'
import { formatTRY } from '../lib/format'
import type { Addon, Product, ReviewRecord } from '../types'

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const {
    storefront,
    addToCart,
    cartCount,
    setCartOpen,
    favoriteIds,
    toggleFavorite,
    transitionRect,
    setTransitionRect,
  } = useStore()

  const cachedProduct = useMemo(
    () => storefront?.products.find((p) => p.slug === slug) ?? null,
    [storefront?.products, slug]
  )

  const [product, setProduct] = useState<Product | null>(cachedProduct)
  const [addons, setAddons] = useState<Addon[]>(storefront?.addons ?? [])
  const [productReviews, setProductReviews] = useState<ReviewRecord[]>([])
  const [loading, setLoading] = useState(!cachedProduct)
  const [error, setError] = useState<string | null>(null)
  const [selectedAddons, setSelectedAddons] = useState<number[]>([])
  const [selectedSizeIdx, setSelectedSizeIdx] = useState(0)

  // 3D FLIP entrance & interactive pointer tilt refs
  const stageContainerRef = useRef<HTMLDivElement | null>(null)
  const tiltLayerRef = useRef<HTMLDivElement | null>(null)
  const bouquetImgRef = useRef<HTMLImageElement | null>(null)
  const targetTiltRef = useRef({ rx: 0, ry: 0, tx: 0, ty: 0 })
  const currentTiltRef = useRef({ rx: 0, ry: 0, tx: 0, ty: 0 })
  const [hasFlipped, setHasFlipped] = useState(false)

  useEffect(() => {
    setSelectedSizeIdx(0)
    if (cachedProduct) {
      setProduct(cachedProduct)
      setAddons(storefront?.addons ?? [])
      setProductReviews(
        (storefront?.reviews ?? []).filter((r) => r.productId === cachedProduct.id || r.productId === 0)
      )
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    apiRequest<{ product: Product; addons: Addon[]; reviews?: ReviewRecord[] }>(`/api/products/${slug ?? ''}`)
      .then((res) => {
        if (cancelled) return
        setProduct(res.product)
        setAddons(res.addons)
        setProductReviews(res.reviews ?? [])
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Buket yüklenemedi.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug, cachedProduct, storefront?.addons, storefront?.reviews])

  // Lift-and-rotate FLIP transition from the clicked storefront card
  useEffect(() => {
    if (!product || hasFlipped) return
    const imgEl = bouquetImgRef.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (imgEl && transitionRect && transitionRect.slug === product.slug && !reduced) {
      const targetRect = imgEl.getBoundingClientRect()
      if (targetRect.width > 0 && targetRect.height > 0) {
        const dx = transitionRect.left + transitionRect.width / 2 - (targetRect.left + targetRect.width / 2)
        const dy = transitionRect.top + transitionRect.height / 2 - (targetRect.top + targetRect.height / 2)
        const scale = Math.max(0.45, Math.min(1.2, transitionRect.width / targetRect.width))

        imgEl.animate(
          [
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale}) rotate(-10deg)`,
              opacity: 0.9,
            },
            {
              transform: `translate3d(${dx * 0.2}px, ${dy * 0.15 - 24}px, 0) scale(${(scale + 1.04) / 2}) rotate(3deg)`,
              opacity: 1,
              offset: 0.55,
            },
            {
              transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
              opacity: 1,
            },
          ],
          {
            duration: 740,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        )
      }
      setTransitionRect(null)
    }
    setHasFlipped(true)
  }, [product, transitionRect, setTransitionRect, hasFlipped])

  // Smooth rAF 3D tilt loop
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    let rafId = 0
    const step = () => {
      const cur = currentTiltRef.current
      const tgt = targetTiltRef.current
      cur.rx += (tgt.rx - cur.rx) * 0.1
      cur.ry += (tgt.ry - cur.ry) * 0.1
      cur.tx += (tgt.tx - cur.tx) * 0.1
      cur.ty += (tgt.ty - cur.ty) * 0.1

      if (tiltLayerRef.current) {
        tiltLayerRef.current.style.transform = `perspective(1100px) rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg) translate3d(${cur.tx.toFixed(1)}px, ${cur.ty.toFixed(1)}px, 0)`
      }
      rafId = window.requestAnimationFrame(step)
    }
    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  const applyPointerTilt = (clientX: number, clientY: number) => {
    const nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1
    const ny = (clientY / Math.max(1, window.innerHeight)) * 2 - 1
    targetTiltRef.current = {
      rx: -ny * 10,
      ry: nx * 13,
      tx: nx * 12,
      ty: ny * 8,
    }
  }

  const resetPointerTilt = () => {
    targetTiltRef.current = { rx: 0, ry: 0, tx: 0, ty: 0 }
  }

  const theme = useMemo(
    () => getContrastTheme(product?.color_code ?? '#F3EFE9'),
    [product?.color_code]
  )

  const toggleAddon = (id: number) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const addonsTotal = useMemo(
    () =>
      selectedAddons.reduce((sum, id) => {
        const found = addons.find((a) => a.id === id)
        return sum + (found?.price ?? 0)
      }, 0),
    [selectedAddons, addons]
  )

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="w-12 h-12 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">Buket Bulunamadı</h1>
        <p className="text-sm text-[#6E655E] mt-2">{error ?? 'Aradığınız ürün şu anda satışta değil.'}</p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Çiçeklere Dön
        </Link>
      </div>
    )
  }

  const ordersEnabled = storefront?.settings.orders_enabled ?? true
  const sizeVariants = product.sizeVariants ?? []
  const selectedSize = sizeVariants[selectedSizeIdx]
  const baseUnitPrice = product.price + (selectedSize?.priceDelta ?? 0)
  const totalUnitPrice = baseUnitPrice + addonsTotal
  const isFav = favoriteIds.includes(product.id)

  return (
    <div
      className="relative min-h-dvh overflow-x-hidden transition-colors duration-700"
      style={{
        backgroundColor: theme.baseHex,
        backgroundImage: `radial-gradient(circle at 38% 42%, ${theme.radialCenterHex} 0%, ${theme.baseHex} 52%, ${theme.radialEdgeHex} 100%)`,
        color: theme.textColor,
      }}
      onMouseMove={(e) => applyPointerTilt(e.clientX, e.clientY)}
      onMouseLeave={resetPointerTilt}
    >
      {/* Drifting flower petals in product's palette */}
      <PetalCanvas colors={theme.petalColors} />

      {/* Minimal Top Bar */}
      <header className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-medium backdrop-blur-md transition-colors"
          style={{
            backgroundColor: theme.surfaceBg,
            border: `1px solid ${theme.surfaceBorder}`,
            color: theme.textColor,
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Tüm Çiçekler</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleFavorite(product.id)}
            aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
            aria-pressed={isFav}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full backdrop-blur-md transition-colors"
            style={{
              backgroundColor: isFav ? theme.buttonBg : theme.surfaceBg,
              border: `1px solid ${isFav ? theme.buttonBg : theme.surfaceBorder}`,
              color: isFav ? theme.buttonText : theme.textColor,
            }}
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Sepeti aç (${cartCount} ürün)`}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold backdrop-blur-md transition-colors"
            style={{
              backgroundColor: theme.buttonBg,
              color: theme.buttonText,
            }}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Sepet</span>
            {cartCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-black/15 tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Showcase */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left / Top: 3D Floating Podium + Rotating Rings + Tiltable Bouquet */}
          <div
            ref={stageContainerRef}
            onTouchMove={(e) => {
              const t = e.touches[0]
              if (t) applyPointerTilt(t.clientX, t.clientY)
            }}
            onTouchEnd={resetPointerTilt}
            className="lg:col-span-7 relative flex items-center justify-center min-h-[380px] sm:min-h-[480px] lg:min-h-[600px] select-none"
          >
            {/* Concentric 3D Orbital Rings */}
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{ perspective: '1000px' }}
            >
              <div
                className="w-[290px] h-[290px] sm:w-[400px] sm:h-[400px] lg:w-[460px] lg:h-[460px] rounded-full cw-orbit-cw"
                style={{
                  border: `1px solid ${theme.ringColor}`,
                }}
              />
              <div
                className="absolute w-[240px] h-[240px] sm:w-[330px] sm:h-[330px] lg:w-[385px] lg:h-[385px] rounded-full cw-orbit-ccw"
                style={{
                  border: `1px dashed ${theme.ringColor}`,
                }}
              />
              <div
                className="hidden sm:block absolute w-[345px] h-[345px] lg:w-[420px] lg:h-[420px] rounded-full cw-orbit-tilt"
                style={{
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
              />
            </div>

            {/* 3D Mouse/Touch Tilt Wrapper */}
            <div
              ref={tiltLayerRef}
              className="relative z-10 flex flex-col items-center justify-center will-change-transform"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Gentle Levitation Wrapper */}
              <div className="cw-float flex flex-col items-center">
                <img
                  ref={bouquetImgRef}
                  src={product.image_url}
                  alt={product.name}
                  className={`w-[250px] h-[310px] sm:w-[330px] sm:h-[410px] lg:w-[390px] lg:h-[480px] object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.28)] ${
                    !transitionRect ? 'cw-stage-enter' : ''
                  }`}
                  draggable={false}
                />
              </div>

              {/* Floating Podium Disc + Soft Ground Shadow */}
              <div aria-hidden="true" className="relative -mt-4 flex flex-col items-center">
                <div
                  className="w-44 sm:w-60 h-6 sm:h-7 rounded-[100%] backdrop-blur-md"
                  style={{
                    backgroundColor: theme.podiumColor,
                    border: `1px solid ${theme.surfaceBorder}`,
                    boxShadow: 'inset 0 1px 8px rgba(255,255,255,0.35), 0 12px 24px rgba(0,0,0,0.18)',
                  }}
                />
                <div
                  className="w-36 sm:w-52 h-4 mt-2 rounded-[100%] blur-md cw-shadow-pulse"
                  style={{ backgroundColor: 'rgba(0,0,0,0.42)' }}
                />
              </div>
            </div>
          </div>

          {/* Right / Bottom: High-Contrast Product Details, Add-ons & Add to Cart */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              {product.categories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {product.categories.map((cat) => (
                    <span
                      key={cat.id}
                      className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium backdrop-blur-md"
                      style={{
                        backgroundColor: theme.surfaceBg,
                        border: `1px solid ${theme.surfaceBorder}`,
                        color: theme.textColor,
                      }}
                    >
                      {cat.name}
                    </span>
                  ))}
                </div>
              )}

              <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08]">
                {product.name}
              </h1>

              <p className="text-2xl sm:text-3xl font-semibold tabular-nums">
                {formatTRY(baseUnitPrice)}
              </p>

              <p
                className="text-sm sm:text-base leading-relaxed"
                style={{ color: theme.mutedTextColor }}
              >
                {product.description}
              </p>
            </div>

            {/* Buket Boyutu Seçimi */}
            {sizeVariants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: theme.mutedTextColor }}>
                  Buket Boyutu
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {sizeVariants.map((variant, idx) => {
                    const active = idx === selectedSizeIdx
                    return (
                      <button
                        key={variant.label}
                        type="button"
                        onClick={() => setSelectedSizeIdx(idx)}
                        aria-pressed={active}
                        className="rounded-xl p-2.5 text-left transition-all"
                        style={{
                          backgroundColor: active ? theme.buttonBg : theme.surfaceBg,
                          color: active ? theme.buttonText : theme.textColor,
                          border: `1px solid ${active ? theme.buttonBg : theme.surfaceBorder}`,
                        }}
                      >
                        <p className="text-xs font-semibold">{variant.label}</p>
                        {variant.stemsNote && (
                          <p className="text-[10px] opacity-80 truncate">{variant.stemsNote}</p>
                        )}
                        <p className="text-xs font-semibold tabular-nums mt-0.5">
                          {variant.priceDelta === 0 ? formatTRY(product.price) : `+${formatTRY(variant.priceDelta)}`}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Yanına Ekle (Add-ons) */}
            {addons.length > 0 && (
              <div
                className="rounded-2xl p-4 sm:p-5 backdrop-blur-md space-y-3"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    <h2 className="text-sm font-semibold">Yanına Ekle</h2>
                  </div>
                  <span className="text-xs" style={{ color: theme.mutedTextColor }}>
                    İsteğe bağlı tamamlayıcılar
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {addons.map((addon) => {
                    const checked = selectedAddons.includes(addon.id)
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() => toggleAddon(addon.id)}
                        aria-pressed={checked}
                        className="flex items-center gap-3 p-2.5 rounded-xl text-left transition-all"
                        style={{
                          backgroundColor: checked ? theme.buttonBg : theme.surfaceBg,
                          color: checked ? theme.buttonText : theme.textColor,
                          border: `1px solid ${checked ? theme.buttonBg : theme.surfaceBorder}`,
                        }}
                      >
                        <img
                          src={addon.image_url}
                          alt={addon.name}
                          className="w-10 h-10 rounded-lg object-cover bg-white/80 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold truncate">{addon.name}</p>
                          <p className="text-xs opacity-80 tabular-nums">
                            +{formatTRY(addon.price)}
                          </p>
                        </div>
                        <span className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 border border-current/25">
                          {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Primary CTA */}
            <div className="space-y-2.5 pt-1">
              {!ordersEnabled && (
                <div
                  className="rounded-xl px-4 py-3 text-xs font-medium"
                  style={{
                    backgroundColor: theme.surfaceBg,
                    border: `1px solid ${theme.surfaceBorder}`,
                  }}
                >
                  {storefront?.settings.orders_disabled_message || 'Şu anda online sipariş alamıyoruz.'}
                </div>
              )}

              <button
                type="button"
                disabled={!ordersEnabled}
                onClick={() => addToCart(product, selectedAddons, 1, selectedSize)}
                className="w-full h-14 px-6 rounded-full font-semibold text-base inline-flex items-center justify-center gap-3 shadow-xl transition-transform active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: theme.buttonBg,
                  color: theme.buttonText,
                }}
              >
                <ShoppingBag className="w-5 h-5" />
                <span>Sepete Ekle</span>
                <span className="opacity-60">·</span>
                <span className="tabular-nums">{formatTRY(totalUnitPrice)}</span>
              </button>

              <p className="text-xs text-center" style={{ color: theme.mutedTextColor }}>
                Antalya içi özel teslimat · Ücretsiz kart notu dahil
              </p>
            </div>

            {productReviews.length > 0 && (
              <div
                className="rounded-2xl p-4 backdrop-blur-md space-y-2.5"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1px solid ${theme.surfaceBorder}`,
                }}
              >
                <p className="text-xs font-semibold uppercase tracking-wider">Müşteri Yorumları</p>
                <div className="space-y-2.5">
                  {productReviews.slice(0, 3).map((rev) => (
                    <div key={rev.id} className="text-xs space-y-1 border-b border-current/10 pb-2 last:border-b-0 last:pb-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{rev.customerName}</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star key={i} className="w-3 h-3 fill-current" />
                          ))}
                        </span>
                      </div>
                      <p style={{ color: theme.mutedTextColor }}>“{rev.comment}”</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <CartDrawer />
    </div>
  )
}
