import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  MessageCircle,
  Package,
  Phone,
  Printer,
  RefreshCw,
  TrendingUp,
} from 'lucide-react'
import { PrintOrderModal } from '../../components/admin/PrintOrderModal'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { buildTelHref, buildWhatsAppUrl, formatDateTR, formatTRY } from '../../lib/format'
import type { OrderRecord } from '../../types'
import { AdminLayout } from './AdminLayout'

interface DashboardData {
  todayDate: string
  kpis: {
    todayOrdersCount: number
    todayRevenue: number
    monthRevenue: number
    monthOrdersCount: number
    pendingPaymentsCount: number
    pendingReviewsCount: number
    todayDeliveriesCount: number
  }
  last7Days: Array<{ date: string; label: string; revenue: number; count: number }>
  todaySchedule: Array<{ slot: string; orders: OrderRecord[] }>
}

export function AdminDashboardPage() {
  const { showToast } = useStore()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [printTarget, setPrintTarget] = useState<{
    order: OrderRecord
    mode: 'card' | 'slip'
  } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<DashboardData>('/api/admin/dashboard')
      setData(res)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Özet yüklenemedi.', 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void load()
  }, [load])

  const maxTrendRevenue = Math.max(1, ...(data?.last7Days.map((d) => d.revenue) ?? [1]))
  const activeSlots = (data?.todaySchedule ?? []).filter((entry) => entry.orders.length > 0)

  return (
    <AdminLayout
      title="Özet & Günün Teslimat Planı"
      subtitle={
        data
          ? `${formatDateTR(data.todayDate)} · Günlük operasyon ve satış özeti`
          : 'Günlük teslimat programı ve ciro takibi'
      }
      actions={
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white border border-[#E8E2D9] text-xs font-semibold text-[#1C1917] hover:border-[#1F3B2E]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Yenile
        </button>
      }
    >
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-[#EFEAE2] animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* 4 KPI Kartı */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#6E655E]">
                <span>Bugünkü Teslimatlar</span>
                <CalendarClock className="w-4 h-4 text-[#1F3B2E]" />
              </div>
              <p className="font-serif text-3xl font-semibold text-[#1C1917] tabular-nums">
                {data.kpis.todayDeliveriesCount}
              </p>
              <p className="text-xs text-[#1F3B2E] font-medium tabular-nums">
                Bugün sipariş ({data.kpis.todayOrdersCount}): {formatTRY(data.kpis.todayRevenue)}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#6E655E]">
                <span>Ödeme Bekleyenler</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <p className="font-serif text-3xl font-semibold text-[#1C1917] tabular-nums">
                {data.kpis.pendingPaymentsCount}
              </p>
              <p className="text-xs text-[#6E655E]">Havale / EFT onayı bekleyen</p>
            </div>

            <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#6E655E]">
                <span>Onay Bekleyen Yorum</span>
                <Package className="w-4 h-4 text-[#1F3B2E]" />
              </div>
              <p className="font-serif text-3xl font-semibold text-[#1C1917] tabular-nums">
                {data.kpis.pendingReviewsCount}
              </p>
              <Link
                to="/yonetim/kampanyalar"
                className="text-xs text-[#1F3B2E] font-medium hover:underline inline-block"
              >
                Yorumları İncele →
              </Link>
            </div>

            <div className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#6E655E]">
                <span>Son 30 Gün Cirosu</span>
                <TrendingUp className="w-4 h-4 text-[#1F3B2E]" />
              </div>
              <p className="font-serif text-3xl font-semibold text-[#1C1917] tabular-nums">
                {formatTRY(data.kpis.monthRevenue)}
              </p>
              <p className="text-xs text-[#6E655E] tabular-nums">
                Toplam {data.kpis.monthOrdersCount} sipariş
              </p>
            </div>
          </div>

          {/* Son 7 Gün Trend Grafiği */}
          <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Son 7 Gün Sipariş Trendi
              </h2>
              <Link
                to="/yonetim/siparisler"
                className="text-xs font-semibold text-[#1F3B2E] hover:underline"
              >
                Tüm Siparişleri Gör →
              </Link>
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-40 pt-4">
              {data.last7Days.map((day) => {
                const pct = Math.max(8, Math.round((day.revenue / maxTrendRevenue) * 100))
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="text-[10px] font-semibold text-[#1C1917] tabular-nums">
                      {day.count > 0 ? `${day.count} sp` : '—'}
                    </span>
                    <div className="w-full max-w-[38px] bg-[#F3EFE9] rounded-t-lg h-24 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-[#1F3B2E] rounded-t-lg transition-all"
                        style={{
                          height: `${day.revenue > 0 ? pct : 4}%`,
                          opacity: day.revenue > 0 ? 1 : 0.25,
                        }}
                        title={`${day.label}: ${formatTRY(day.revenue)} (${day.count} sipariş)`}
                      />
                    </div>
                    <span className="text-[10px] text-[#6E655E] font-medium whitespace-nowrap">
                      {day.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Günün Saat Aralığı Bazlı Teslimat Planı */}
          <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Bugünün Teslimat Programı ({data.kpis.todayDeliveriesCount})
            </h2>

            {activeSlots.length === 0 ? (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D9] py-10 px-4 text-center text-xs text-[#6E655E]">
                <CheckCircle2 className="w-8 h-8 text-[#1F3B2E] mx-auto mb-2 opacity-60" />
                Bugün ({formatDateTR(data.todayDate)}) tarihli bekleyen teslimat görünmüyor.
              </div>
            ) : (
              <div className="space-y-5">
                {activeSlots.map(({ slot, orders: list }) => (
                  <div key={slot} className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        {slot} ({list.length})
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {list.map((order) => (
                        <div
                          key={order.id}
                          className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D9] p-4 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#1C1917]">
                              #{order.orderNumber} · {order.status}
                            </span>
                            <span className="font-semibold text-[#1F3B2E] tabular-nums">
                              {formatTRY(order.total)}
                            </span>
                          </div>
                          <p className="text-[#1C1917] font-medium">
                            Alıcı: {order.recipientName} ({order.neighborhood}, {order.district})
                          </p>
                          <p className="text-[#6E655E] truncate">
                            {order.items.map((i) => `${i.quantity}x ${i.product_name}`).join(', ')}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E8E2D9] flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <a
                                href={buildWhatsAppUrl(
                                  order.recipientPhone,
                                  `Merhaba ${order.recipientName}, Çiçekçiw teslimatınız (${order.orderNumber}) için yazıyoruz.`
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E8E2D9] text-[#1F3B2E] font-medium"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Alıcı WA
                              </a>
                              <a
                                href={buildTelHref(order.recipientPhone)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E8E2D9] text-[#1C1917] font-medium"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                Ara
                              </a>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPrintTarget({ order, mode: 'slip' })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E8E2D9] text-[#1C1917] font-medium hover:border-[#1F3B2E]"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Kurye Fişi
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {printTarget && (
        <PrintOrderModal
          order={printTarget.order}
          mode={printTarget.mode}
          onClose={() => setPrintTarget(null)}
        />
      )}
    </AdminLayout>
  )
}
