import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import type { Banner } from '../types'

interface BannerSliderProps {
  banners: Banner[]
}

export function BannerSlider({ banners }: BannerSliderProps) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)

  const count = banners.length

  useEffect(() => {
    if (count <= 1 || paused) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count)
    }, 5200)
    return () => window.clearInterval(timer)
  }, [count, paused])

  useEffect(() => {
    if (index >= count && count > 0) {
      setIndex(0)
    }
  }, [count, index])

  if (count === 0) return null

  const goPrev = () => setIndex((prev) => (prev - 1 + count) % count)
  const goNext = () => setIndex((prev) => (prev + 1) % count)

  return (
    <section aria-label="Kampanya ve özel gün görselleri" className="w-full">
      <div
        className="relative overflow-hidden rounded-2xl border border-[#E8E2D9] bg-[#F3EFE9]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
          const delta = endX - touchStartX.current
          if (Math.abs(delta) > 40) {
            if (delta < 0) goNext()
            else goPrev()
          }
          touchStartX.current = null
        }}
      >
        <div
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
        >
          {banners.map((banner, idx) => (
            <div key={banner.id} className="w-full shrink-0 aspect-[16/7] sm:aspect-[21/7] max-h-[340px]">
              <img
                src={banner.image_url}
                alt={banner.alt_text || 'Çiçekçiw özel gün aranjmanı'}
                loading={idx === 0 ? 'eager' : 'lazy'}
                fetchPriority={idx === 0 ? 'high' : 'auto'}
                decoding="async"
                className="w-full h-full object-cover select-none"
                draggable={false}
              />
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Önceki görsel"
              className="hidden sm:flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FAF8F5]/85 text-[#1C1917] border border-[#E8E2D9] shadow-sm hover:bg-[#FAF8F5] transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Sonraki görsel"
              className="hidden sm:flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#FAF8F5]/85 text-[#1C1917] border border-[#E8E2D9] shadow-sm hover:bg-[#FAF8F5] transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Slaytı devam ettir' : 'Slaytı duraklat'}
              className="flex items-center justify-center absolute right-3 bottom-3 w-9 h-9 rounded-full bg-[#FAF8F5]/85 text-[#1C1917] border border-[#E8E2D9] shadow-sm hover:bg-[#FAF8F5] transition-colors"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex items-center justify-center gap-2 mt-3" role="tablist" aria-label="Banner sayfaları">
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`${i + 1}. kampanya görseli`}
              onClick={() => setIndex(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === index ? 'w-6 bg-[#1F3B2E]' : 'w-2 bg-[#D6CFC5] hover:bg-[#A89F94]'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  )
}
