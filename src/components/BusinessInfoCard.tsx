import { useEffect, useMemo, useState } from 'react'
import { Clock, CreditCard, MapPin, Timer, X } from 'lucide-react'
import { formatTRY, formatWorkingDaysSummary } from '../lib/format'
import type { DeliveryZone, StoreSettings, TodayAvailability } from '../types'

interface BusinessInfoCardProps {
  settings: StoreSettings
  today: TodayAvailability
  zones: DeliveryZone[]
}

export function BusinessInfoCard({ settings, today, zones }: BusinessInfoCardProps) {
  const [zonesOpen, setZonesOpen] = useState(false)

  const districts = useMemo(() => {
    const map = new Map<string, DeliveryZone[]>()
    for (const z of zones) {
      const list = map.get(z.district) ?? []
      list.push(z)
      map.set(z.district, list)
    }
    return [...map.entries()]
  }, [zones])

  useEffect(() => {
    if (!zonesOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZonesOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [zonesOpen])

  const districtNames = districts.map(([name]) => name).join(', ')

  return (
    <>
      <section
        aria-label="İşletme ve teslimat bilgileri"
        className="rounded-2xl bg-white border border-[#E8E2D9] px-4 py-4 sm:px-6 sm:py-5 shadow-[0_1px_2px_rgba(28,25,23,0.03)]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F3EFE9] text-[#1F3B2E] flex items-center justify-center shrink-0">
              <Timer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-[#6E655E]">
                Aynı Gün Son Sipariş
              </p>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-sm font-semibold text-[#1C1917] tabular-nums">
                  {settings.same_day_cutoff}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    today.sameDayAllowed
                      ? 'bg-[#E6EFEA] text-[#1F3B2E]'
                      : 'bg-[#F3EFE9] text-[#6E655E]'
                  }`}
                >
                  {today.sameDayAllowed ? 'Bugün açık' : 'Yarına açık'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F3EFE9] text-[#1F3B2E] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-[#6E655E]">
                Çalışma Saatleri
              </p>
              <p className="text-sm font-semibold text-[#1C1917] mt-0.5 tabular-nums">
                {settings.open_time} – {settings.close_time}
              </p>
              <p className="text-xs text-[#6E655E] truncate">
                {formatWorkingDaysSummary(settings.working_days)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F3EFE9] text-[#1F3B2E] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-[#6E655E]">
                Teslimat Bölgeleri
              </p>
              <p className="text-sm font-semibold text-[#1C1917] mt-0.5 truncate">
                Antalya ({districts.length} ilçe)
              </p>
              <button
                type="button"
                onClick={() => setZonesOpen(true)}
                className="text-xs font-medium text-[#1F3B2E] underline underline-offset-4 hover:text-[#172C22] mt-0.5 text-left truncate max-w-full"
              >
                {districtNames ? `${districtNames} · Mahalleleri gör` : 'Bölgeleri gör'}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F3EFE9] text-[#1F3B2E] flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-[#6E655E]">
                Ödeme Yöntemleri
              </p>
              <p className="text-sm font-semibold text-[#1C1917] mt-0.5">
                Havale / EFT · Kapıda Ödeme
              </p>
              <p className="text-xs text-[#6E655E]">
                Kapıda ödeme kendinize gönderimlerde
              </p>
            </div>
          </div>
        </div>
      </section>

      {zonesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="zones-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZonesOpen(false)
          }}
        >
          <div className="w-full sm:max-w-2xl max-h-[85dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#FAF8F5] border border-[#E8E2D9] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E2D9] bg-white">
              <div>
                <h2 id="zones-modal-title" className="font-serif text-2xl font-semibold text-[#1C1917]">
                  Antalya Aktif Teslimat Bölgeleri
                </h2>
                <p className="text-xs text-[#6E655E] mt-0.5">
                  Listelenen mahallelere aynı gün veya ileri tarihli teslimat yapılmaktadır.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZonesOpen(false)}
                aria-label="Kapat"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#F3EFE9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-5">
              {districts.length === 0 ? (
                <p className="text-sm text-[#6E655E]">Şu anda aktif teslimat bölgesi bulunmuyor.</p>
              ) : (
                districts.map(([district, list]) => (
                  <div key={district} className="rounded-xl bg-white border border-[#E8E2D9] p-4">
                    <h3 className="text-sm font-semibold text-[#1F3B2E] mb-3">
                      {district} ({list.length} mahalle)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {list.map((z) => (
                        <div
                          key={z.id}
                          className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[#FAF8F5] border border-[#EFEAE2]"
                        >
                          <span className="text-[#1C1917] font-medium">{z.neighborhood}</span>
                          <span className="text-[#6E655E] tabular-nums">
                            {z.delivery_fee > 0 ? `+${formatTRY(z.delivery_fee)}` : 'Ücretsiz'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
