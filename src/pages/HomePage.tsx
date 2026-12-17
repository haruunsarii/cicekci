import { useMemo, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Heart, RefreshCw, Sparkles, Star } from 'lucide-react'
import { BannerSlider } from '../components/BannerSlider'
import { BusinessInfoCard } from '../components/BusinessInfoCard'
import { Layout } from '../components/Layout'
import { useStore } from '../context/StoreContext'
import { formatTRY } from '../lib/format'
import type { Product } from '../types'

export function HomePage() {
  const { storefront, storeLoading, storeError, refreshStorefront, setTransitionRect, favoriteIds, toggleFavorite } = useStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const cardImgRefs = useRef<Record<string, HTMLImageElement | null>>({})

  const activeCategorySlug = searchParams.get('kategori') || 'tumu'

  const filteredProducts = useMemo(() => {
    if (!storefront) return []
    if (activeCategorySlug === 'tumu') return storefront.products
    return storefront.products.filter((p) =>
      p.categories.some((c) => c.slug === activeCategorySlug)
    )
  }, [storefront, activeCategorySlug])

  const selectCategory = (slug: string) => {
    const next = new URLSearchParams(searchParams)
    if (slug === 'tumu') next.delete('kategori')
    else next.set('kategori', slug)
    setSearchParams(next)
  }

  const handleProductOpen = (product: Product) => {
    const imgEl = cardImgRefs.current[product.slug]
    if (imgEl) {
      const rect = imgEl.getBoundingClientRect()
      setTransitionRect({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        slug: product.slug,
      })
    } else {
      setTransitionRect(null)
    }
    navigate(`/urun/${product.slug}`)
  }

  if (storeLoading && !storefront) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          <div className="w-full aspect-[16/7] sm:aspect-[21/7] max-h-[340px] rounded-2xl bg-[#EFEAE2] animate-pulse" />
          <div className="h-24 rounded-2xl bg-[#EFEAE2] animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-[420px] rounded-2xl bg-[#EFEAE2] animate-pulse" />
            ))}
          </div>
        </div>
      </Layout>
    )
  }

  if (storeError && !storefront) {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-4 py-20 text-center">
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">Bağlantı Kurulamadı</h1>
          <p className="text-sm text-[#6E655E] mt-2">{storeError}</p>
          <button
            type="button"
            onClick={() => void refreshStorefront()}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-medium hover:bg-[#172C22]"
          >
            <RefreshCw className="w-4 h-4" />
            Tekrar Dene
          </button>
        </div>
      </Layout>
    )
  }

  if (!storefront) return null

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
        {/* Strictly image-only sliding campaign banners */}
        <BannerSlider banners={storefront.banners} />

        {/* Compact business information card */}
        <BusinessInfoCard
          settings={storefront.settings}
          today={storefront.today}
          zones={storefront.zones}
        />

        {/* Custom Bouquet Builder Editorial Invite */}
        <section
          aria-label="Kendi buketini tasarla"
          className="rounded-2xl bg-[#F3EFE9] border border-[#E8E2D9] px-5 py-5 sm:px-7 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1F3B2E]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Kişisel Atölye</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Kendi Buketini Adet Adet Tasarla
            </h2>
            <p className="text-xs sm:text-sm text-[#6E655E]">
              Gül, şakayık, ayçiçeği, papatya ve yeşilliklerden dilediğiniz adette seçin; sargı ve
              kurdelesini canlı önizlemeyle belirleyin.
            </p>
          </div>
          <Link
            to="/buket-tasarla"
            className="shrink-0 inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold hover:bg-[#172C22] transition-colors"
          >
            <span>Buketini Tasarla</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </section>

        {/* Editorial Title + Category Filter Bar */}
        <section aria-labelledby="bouquet-catalog-heading" className="space-y-5 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1
                id="bouquet-catalog-heading"
                className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] tracking-tight"
              >
                Antalya Taze Buket Koleksiyonu
              </h1>
              <p className="text-sm text-[#6E655E] mt-1">
                Her biri özenle hazırlanan imza buketlerimiz aynı gün teslimatla kapınızda.
              </p>
            </div>
            <span className="text-xs font-medium text-[#6E655E] tabular-nums">
              {filteredProducts.length} tasarım listeleniyor
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Çiçek kategorileri"
            className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategorySlug === 'tumu'}
              onClick={() => selectCategory('tumu')}
              className={`shrink-0 h-10 px-4 rounded-full text-sm font-medium border transition-colors ${
                activeCategorySlug === 'tumu'
                  ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                  : 'bg-white text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
              }`}
            >
              Tümü
            </button>
            {storefront.categories.map((cat) => {
              const selected = activeCategorySlug === cat.slug
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectCategory(cat.slug)}
                  className={`shrink-0 h-10 px-4 rounded-full text-sm font-medium border transition-colors ${
                    selected
                      ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                      : 'bg-white text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                  }`}
                >
                  {cat.name}
                </button>
              )
            })}
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E8E2D9] py-16 px-4 text-center">
              <p className="font-serif text-2xl font-semibold text-[#1C1917]">
                Bu kategoride henüz buket bulunmuyor
              </p>
              <p className="text-sm text-[#6E655E] mt-1">
                Diğer çiçek koleksiyonlarımızı inceleyebilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => selectCategory('tumu')}
                className="mt-4 px-5 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-medium hover:bg-[#172C22]"
              >
                Tüm Buketleri Göster
              </button>
            </div>
          ) : (
            <div
              key={activeCategorySlug}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
            >
              {filteredProducts.map((product, idx) => {
                const isFav = favoriteIds.includes(product.id)
                return (
                <article
                  key={product.id}
                  className="group cw-grid-card-in relative"
                  style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
                >
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(product.id)}
                    aria-label={isFav ? `${product.name} favorilerden çıkar` : `${product.name} favorilere ekle`}
                    aria-pressed={isFav}
                    className={`absolute top-3.5 left-3.5 z-20 w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                      isFav
                        ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                        : 'bg-white/85 text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProductOpen(product)}
                    className="w-full text-left block rounded-2xl focus-visible:ring-2 focus-visible:ring-[#1F3B2E]"
                  >
                    <div className="relative rounded-2xl bg-[#F3EFE9] border border-[#E8E2D9]/80 aspect-[4/5] p-6 sm:p-8 flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[0_18px_40px_rgba(28,25,23,0.08)]">
                      {/* Soft ambient color aura hint */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-20 group-hover:opacity-30 transition-opacity duration-500"
                        style={{
                          background: `radial-gradient(circle at 50% 48%, ${product.color_code}, transparent 72%)`,
                        }}
                      />
                      <img
                        ref={(el) => {
                          cardImgRefs.current[product.slug] = el
                        }}
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        className="relative z-10 w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(28,25,23,0.12)] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/85 border border-[#E8E2D9] flex items-center justify-center text-[#1C1917] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>

                    <div className="pt-3.5 px-1 flex items-baseline justify-between gap-3">
                      <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1C1917] leading-tight group-hover:text-[#1F3B2E] transition-colors">
                        {product.name}
                      </h2>
                      <span className="text-base font-semibold text-[#1C1917] tabular-nums shrink-0">
                        {formatTRY(product.price)}
                      </span>
                    </div>
                  </button>
                </article>
                )
              })}
            </div>
          )}
        </section>

        {/* Approved Customer Reviews */}
        {storefront.reviews && storefront.reviews.length > 0 && (
          <section aria-labelledby="reviews-heading" className="space-y-4 pt-4">
            <div>
              <h2
                id="reviews-heading"
                className="font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917]"
              >
                Müşteri Değerlendirmeleri
              </h2>
              <p className="text-xs sm:text-sm text-[#6E655E] mt-0.5">
                Gerçek Antalya siparişlerinden onaylanmış müşteri yorumları
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {storefront.reviews.slice(0, 6).map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${rev.rating} yıldız`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-current' : 'text-stone-300'}`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[#6E655E]">{rev.productName}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed">“{rev.comment}”</p>
                  <p className="text-xs font-semibold text-[#1F3B2E]">{rev.customerName}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </Layout>
  )
}
