import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'
import { Layout } from '../components/Layout'
import { LiveBouquetPreview } from '../components/LiveBouquetPreview'
import { useStore } from '../context/StoreContext'
import { BOUQUET_PRESETS, RIBBON_OPTIONS, WRAP_OPTIONS } from '../lib/bouquetConfig'
import { formatTRY } from '../lib/format'
import type { CustomBouquetStemSelection, RibbonStyleId, WrapStyleId } from '../types'

const MIN_STEMS = 3
const MAX_STEMS = 60

type BuilderStep = 1 | 2 | 3
type StemCategoryFilter = 'Tümü' | 'Ana Çiçek' | 'Tamamlayıcı' | 'Yeşillik'

export function BouquetBuilderPage() {
  const { storefront, storeLoading, addCustomBouquetToCart, showToast } = useStore()

  const [step, setStep] = useState<BuilderStep>(1)
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>('forward')
  const [categoryFilter, setCategoryFilter] = useState<StemCategoryFilter>('Tümü')
  const [stemCounts, setStemCounts] = useState<Record<number, number>>({})
  const [wrapStyle, setWrapStyle] = useState<WrapStyleId>('kraft')
  const [ribbonStyle, setRibbonStyle] = useState<RibbonStyleId>('bordo')
  const [selectedAddons, setSelectedAddons] = useState<number[]>([])

  const stems = storefront?.stems ?? []
  const addons = storefront?.addons ?? []
  const ordersEnabled = storefront?.settings.orders_enabled ?? true

  const filteredStems = useMemo(() => {
    if (categoryFilter === 'Tümü') return stems
    return stems.filter((s) => s.category === categoryFilter)
  }, [stems, categoryFilter])

  const selectedStems = useMemo<CustomBouquetStemSelection[]>(() => {
    return stems
      .filter((s) => (stemCounts[s.id] ?? 0) > 0)
      .map((s) => ({
        stemId: s.id,
        name: s.name,
        count: stemCounts[s.id] ?? 0,
        unitPrice: s.unit_price,
        colorCode: s.color_code,
        flowerShape: s.flower_shape,
        imageUrl: s.image_url,
      }))
  }, [stems, stemCounts])

  const totalStems = useMemo(
    () => selectedStems.reduce((sum, s) => sum + s.count, 0),
    [selectedStems]
  )

  const stemsSubtotal = useMemo(
    () => selectedStems.reduce((sum, s) => sum + s.unitPrice * s.count, 0),
    [selectedStems]
  )

  const selectedWrap = useMemo(
    () => WRAP_OPTIONS.find((w) => w.id === wrapStyle) ?? WRAP_OPTIONS[0],
    [wrapStyle]
  )

  const selectedRibbon = useMemo(
    () => RIBBON_OPTIONS.find((r) => r.id === ribbonStyle) ?? RIBBON_OPTIONS[0],
    [ribbonStyle]
  )

  const addonsTotal = useMemo(
    () =>
      selectedAddons.reduce((sum, id) => {
        const found = addons.find((a) => a.id === id)
        return sum + (found?.price ?? 0)
      }, 0),
    [selectedAddons, addons]
  )

  const grandTotal = stemsSubtotal + selectedWrap.price + addonsTotal

  const updateStemCount = (stemId: number, delta: number) => {
    setStemCounts((prev) => {
      const current = prev[stemId] ?? 0
      const nextVal = Math.max(0, current + delta)
      const otherTotal = Object.entries(prev).reduce(
        (sum, [id, c]) => (Number(id) === stemId ? sum : sum + c),
        0
      )
      if (otherTotal + nextVal > MAX_STEMS) {
        showToast(`Bir buket en fazla ${MAX_STEMS} dal çiçek içerebilir.`, 'info')
        return prev
      }
      if (nextVal === 0) {
        const copy = { ...prev }
        delete copy[stemId]
        return copy
      }
      return { ...prev, [stemId]: nextVal }
    })
  }

  const applyPreset = (presetId: string) => {
    const preset = BOUQUET_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    const nextMap: Record<number, number> = {}
    for (const item of preset.stemsBySlug) {
      const match = stems.find((s) => s.slug === item.slug)
      if (match) nextMap[match.id] = item.count
    }
    setStemCounts(nextMap)
    setWrapStyle(preset.wrapStyle)
    setRibbonStyle(preset.ribbonStyle)
    showToast(`${preset.title} şablonu uygulandı. Dilediğiniz gibi düzenleyebilirsiniz.`, 'info')
  }

  const goStep = (target: BuilderStep) => {
    if (target > 1 && totalStems < MIN_STEMS) {
      showToast(`Devam etmek için en az ${MIN_STEMS} dal çiçek seçmelisiniz.`, 'info')
      return
    }
    setStepDirection(target >= step ? 'forward' : 'backward')
    setStep(target)
  }

  const handleAddToCart = () => {
    if (totalStems < MIN_STEMS) {
      showToast(`Özel buket için en az ${MIN_STEMS} dal çiçek seçmelisiniz.`, 'error')
      return
    }
    addCustomBouquetToCart({
      stems: selectedStems,
      wrapStyle,
      ribbonStyle,
      addonIds: selectedAddons,
    })
  }

  if (storeLoading && !storefront) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 h-[440px] rounded-2xl bg-[#EFEAE2] animate-pulse" />
          <div className="lg:col-span-7 h-[440px] rounded-2xl bg-[#EFEAE2] animate-pulse" />
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Header & Stepper */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E655E] hover:text-[#1C1917] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Hazır Buketlere Dön
            </Link>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] tracking-tight">
              Kendi Buketini Tasarla
            </h1>
            <p className="text-sm text-[#6E655E] mt-1">
              Her çiçek türünden dilediğiniz adette ekleyin, sargı ve kurdelesini seçerek kişisel
              buketinizi oluşturun.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Buket tasarım adımları"
            className="flex items-center gap-1.5 bg-white border border-[#E8E2D9] p-1 rounded-full self-start md:self-auto"
          >
            {(
              [
                { id: 1, label: '1. Çiçekler' },
                { id: 2, label: '2. Sargı & Kurdele' },
                { id: 3, label: '3. Özet' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={step === s.id}
                onClick={() => goStep(s.id)}
                className={`h-9 px-3.5 rounded-full text-xs font-semibold transition-colors ${
                  step === s.id
                    ? 'bg-[#1F3B2E] text-[#FAF8F5]'
                    : 'text-[#6E655E] hover:text-[#1C1917]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Studio Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Live Visual Preview (Sticky on Desktop) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <LiveBouquetPreview
              stems={selectedStems}
              wrapStyle={wrapStyle}
              ribbonStyle={ribbonStyle}
            />

            <div className="rounded-2xl bg-white border border-[#E8E2D9] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6E655E]">
                    Seçilen Toplam
                  </p>
                  <p className="text-sm font-semibold text-[#1C1917] tabular-nums mt-0.5">
                    {totalStems} Dal Çiçek{' '}
                    {totalStems < MIN_STEMS && (
                      <span className="text-xs font-normal text-amber-800">
                        (En az {MIN_STEMS} dal seçiniz)
                      </span>
                    )}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6E655E]">
                    Buket Tutarı
                  </p>
                  <p className="text-xl font-bold text-[#1F3B2E] tabular-nums">
                    {formatTRY(grandTotal)}
                  </p>
                </div>
              </div>

              {selectedStems.length > 0 && (
                <div className="pt-2.5 border-t border-[#EFEAE2] flex flex-wrap gap-1.5">
                  {selectedStems.map((s) => (
                    <span
                      key={s.stemId}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E2D9] text-xs"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: s.colorCode }}
                      />
                      <span className="font-semibold tabular-nums">{s.count}×</span>
                      <span>{s.name}</span>
                    </span>
                  ))}
                </div>
              )}

              {totalStems > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStemCounts({})
                    setSelectedAddons([])
                    setStep(1)
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6E655E] hover:text-[#1C1917]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Tasarımı Sıfırla
                </button>
              )}
            </div>
          </div>

          {/* Right: Interactive Guided Steps */}
          <div className="lg:col-span-7">
            <div
              key={`builder-step-${step}`}
              className={stepDirection === 'forward' ? 'cw-step-forward' : 'cw-step-backward'}
            >
              {step === 1 && (
                <section className="space-y-5">
                  {/* Quick-Start Presets */}
                  <div className="rounded-2xl bg-white border border-[#E8E2D9] p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#1F3B2E]">
                      <Sparkles className="w-4 h-4" />
                      <span>Hazır Başlangıç Önerileri (Tek Tıkla Doldur)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {BOUQUET_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset.id)}
                          className="p-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] hover:border-[#1F3B2E] text-left transition-colors"
                        >
                          <p className="text-xs font-semibold text-[#1C1917]">{preset.title}</p>
                          <p className="text-[11px] text-[#6E655E] mt-0.5">{preset.subtitle}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Stem Category Filter */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {(['Tümü', 'Ana Çiçek', 'Tamamlayıcı', 'Yeşillik'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`shrink-0 h-10 px-4 rounded-full text-xs font-semibold border transition-colors ${
                          categoryFilter === cat
                            ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                            : 'bg-white text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Stem Grid with Accessible Quantity Steppers */}
                  <div
                    key={categoryFilter}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 cw-panel-reveal"
                  >
                    {filteredStems.map((stem) => {
                      const count = stemCounts[stem.id] ?? 0
                      return (
                        <div
                          key={stem.id}
                          className={`rounded-2xl bg-white border p-4 flex flex-col justify-between gap-3 transition-colors ${
                            count > 0
                              ? 'border-[#1F3B2E] ring-1 ring-[#1F3B2E]/20'
                              : 'border-[#E8E2D9]'
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl p-1.5 flex items-center justify-center shrink-0 relative overflow-hidden bg-[#F3EFE9] border border-[#E8E2D9]/70">
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 opacity-20"
                                style={{
                                  background: `radial-gradient(circle at 50% 45%, ${stem.color_code}, transparent 72%)`,
                                }}
                              />
                              <img
                                src={stem.image_url}
                                alt={stem.name}
                                className="relative z-10 w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(28,25,23,0.16)]"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                  style={{ backgroundColor: stem.color_code }}
                                />
                                <span className="text-[11px] font-medium text-[#6E655E]">
                                  {stem.category}
                                </span>
                              </div>
                              <h2 className="font-serif text-lg font-semibold text-[#1C1917] leading-snug mt-0.5">
                                {stem.name}
                              </h2>
                              <p className="text-xs text-[#6E655E] line-clamp-2 mt-0.5">
                                {stem.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2.5 border-t border-[#EFEAE2]">
                            <div>
                              <span className="text-sm font-semibold text-[#1C1917] tabular-nums">
                                {formatTRY(stem.unit_price)}
                              </span>
                              <span className="text-[11px] text-[#6E655E]"> / dal</span>
                            </div>

                            <div className="inline-flex items-center rounded-full border border-[#E8E2D9] bg-[#FAF8F5]">
                              <button
                                type="button"
                                disabled={count === 0}
                                onClick={() => updateStemCount(stem.id, -1)}
                                aria-label={`${stem.name} adetini azalt`}
                                className="w-10 h-10 flex items-center justify-center rounded-l-full text-[#1C1917] hover:bg-[#EFEAE2] disabled:opacity-35"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <span
                                className="w-8 text-center text-sm font-bold tabular-nums"
                                aria-label={`${stem.name} adeti`}
                              >
                                {count}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateStemCount(stem.id, 1)}
                                aria-label={`${stem.name} adetini artır`}
                                className="w-10 h-10 flex items-center justify-center rounded-r-full bg-[#1F3B2E] text-[#FAF8F5] hover:bg-[#172C22]"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={totalStems < MIN_STEMS}
                      onClick={() => goStep(2)}
                      className="h-12 px-7 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#172C22] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <span>Sargı ve Kurdele Seç</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </section>
              )}

              {step === 2 && (
                <section className="space-y-6">
                  <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
                    <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                      Buket Sargısı Seçin
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {WRAP_OPTIONS.map((w) => {
                        const active = wrapStyle === w.id
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setWrapStyle(w.id)}
                            className={`p-4 rounded-xl border text-left flex items-center gap-3.5 transition-all ${
                              active
                                ? 'border-[#1F3B2E] bg-[#E6EFEA]/45 ring-1 ring-[#1F3B2E]/25'
                                : 'border-[#E8E2D9] bg-[#FAF8F5] hover:border-[#1F3B2E]'
                            }`}
                          >
                            <span
                              className="w-10 h-10 rounded-full border shrink-0"
                              style={{ backgroundColor: w.paperColor, borderColor: w.borderColor }}
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-[#1C1917]">{w.label}</p>
                              <p className="text-xs text-[#6E655E]">{w.subtitle}</p>
                            </div>
                            <span className="text-xs font-semibold text-[#1F3B2E] tabular-nums shrink-0">
                              {w.price === 0 ? 'Dahil' : `+${formatTRY(w.price)}`}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
                    <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                      Kurdele Rengi Seçin
                    </h2>
                    <div className="flex flex-wrap gap-2.5">
                      {RIBBON_OPTIONS.map((r) => {
                        const active = ribbonStyle === r.id
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setRibbonStyle(r.id)}
                            className={`h-11 px-4 rounded-full border inline-flex items-center gap-2.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                                : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-black/20"
                              style={{ backgroundColor: r.colorHex }}
                            />
                            <span>{r.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => goStep(1)}
                      className="h-11 px-5 rounded-full border border-[#E8E2D9] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Çiçeklere Dön
                    </button>
                    <button
                      type="button"
                      onClick={() => goStep(3)}
                      className="h-12 px-7 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#172C22]"
                    >
                      <span>Özet ve Tamamlayıcılar</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </section>
              )}

              {step === 3 && (
                <section className="space-y-6">
                  {addons.length > 0 && (
                    <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                          Yanına Ekle
                        </h2>
                        <span className="text-xs text-[#6E655E]">İsteğe bağlı</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {addons.map((addon) => {
                          const checked = selectedAddons.includes(addon.id)
                          return (
                            <button
                              key={addon.id}
                              type="button"
                              aria-pressed={checked}
                              onClick={() =>
                                setSelectedAddons((prev) =>
                                  checked ? prev.filter((id) => id !== addon.id) : [...prev, addon.id]
                                )
                              }
                              className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                                checked
                                  ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                                  : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                              }`}
                            >
                              <img
                                src={addon.image_url}
                                alt={addon.name}
                                className="w-11 h-11 rounded-lg bg-white object-cover shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold truncate">{addon.name}</p>
                                <p className="text-xs opacity-80 tabular-nums">
                                  +{formatTRY(addon.price)}
                                </p>
                              </div>
                              <span className="w-6 h-6 rounded-full border border-current/30 flex items-center justify-center shrink-0">
                                {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
                    <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                      Özel Buket Reçeteniz
                    </h2>
                    <div className="space-y-2 text-xs">
                      {selectedStems.map((s) => (
                        <div key={s.stemId} className="flex justify-between text-[#44403C]">
                          <span>
                            {s.count}× {s.name}
                          </span>
                          <span className="tabular-nums font-medium">
                            {formatTRY(s.unitPrice * s.count)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between text-[#44403C] pt-2 border-t border-[#EFEAE2]">
                        <span>Sargı: {selectedWrap.label}</span>
                        <span className="tabular-nums font-medium">
                          {selectedWrap.price === 0 ? 'Dahil' : formatTRY(selectedWrap.price)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#44403C]">
                        <span>Kurdele: {selectedRibbon.label}</span>
                        <span>Dahil</span>
                      </div>
                      {selectedAddons.map((id) => {
                        const ad = addons.find((a) => a.id === id)
                        if (!ad) return null
                        return (
                          <div key={id} className="flex justify-between text-[#44403C]">
                            <span>+ {ad.name}</span>
                            <span className="tabular-nums font-medium">{formatTRY(ad.price)}</span>
                          </div>
                        )
                      })}
                      <div className="flex justify-between text-base font-bold text-[#1C1917] pt-3 border-t border-[#E8E2D9]">
                        <span>Toplam</span>
                        <span className="tabular-nums">{formatTRY(grandTotal)}</span>
                      </div>
                    </div>
                  </div>

                  {!ordersEnabled && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                      {storefront?.settings.orders_disabled_message ||
                        'Şu anda online sipariş alamıyoruz.'}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => goStep(2)}
                      className="h-11 px-5 rounded-full border border-[#E8E2D9] bg-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Sargı & Kurdeleye Dön
                    </button>

                    <button
                      type="button"
                      disabled={!ordersEnabled || totalStems < MIN_STEMS}
                      onClick={handleAddToCart}
                      className="h-13 px-7 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold inline-flex items-center justify-center gap-2.5 hover:bg-[#172C22] disabled:opacity-50 transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>Özel Buketi Sepete Ekle</span>
                      <span className="opacity-60">·</span>
                      <span className="tabular-nums">{formatTRY(grandTotal)}</span>
                    </button>
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}
