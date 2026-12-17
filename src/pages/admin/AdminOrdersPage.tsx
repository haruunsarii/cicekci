import React, { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Camera,
  FileCheck2,
  Loader2,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { PrintOrderModal } from '../../components/admin/PrintOrderModal'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import {
  buildTelHref,
  buildWhatsAppUrl,
  formatDateTR,
  formatDateTimeTR,
  formatTRY,
} from '../../lib/format'
import type { OrderRecord, OrderStatus } from '../../types'
import { AdminLayout } from './AdminLayout'

const ORDER_STATUSES: OrderStatus[] = [
  'Yeni Sipariş',
  'Ödeme Bekleniyor',
  'Hazırlanıyor',
  'Yolda',
  'Teslim Edildi',
]

const STATUS_STYLE: Record<OrderStatus, string> = {
  'Yeni Sipariş': 'bg-sky-50 text-sky-900 border-sky-200',
  'Ödeme Bekleniyor': 'bg-amber-50 text-amber-900 border-amber-200',
  Hazırlanıyor: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  Yolda: 'bg-stone-100 text-stone-900 border-stone-300',
  'Teslim Edildi': 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]',
}

export function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { showToast } = useStore()

  const statusFilter = searchParams.get('status') || ''
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '')

  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [uploadingPhotoId, setUploadingPhotoId] = useState<number | null>(null)
  const [printTarget, setPrintTarget] = useState<{
    order: OrderRecord
    mode: 'card' | 'slip'
  } | null>(null)
  const [imagePreview, setImagePreview] = useState<{ url: string; title: string } | null>(null)

  useEffect(() => {
    if (!imagePreview) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImagePreview(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [imagePreview])

  const handlePreparedPhotoUpload = async (
    orderId: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingPhotoId(orderId)
    try {
      const imageDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Görsel okunamadı.'))
        reader.readAsDataURL(file)
      })
      const res = await apiRequest<{ preparedPhotoUrl: string }>(
        `/api/admin/orders/${orderId}/prepared-photo`,
        {
          method: 'POST',
          body: JSON.stringify({ imageDataUrl }),
        }
      )
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, preparedPhotoUrl: res.preparedPhotoUrl } : o))
      )
      showToast('Hazırlanan buket fotoğrafı yüklendi ve müşteriye bildirim e-postası oluşturuldu.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.', 'error')
    } finally {
      setUploadingPhotoId(null)
    }
  }

  const loadOrders = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.set('status', statusFilter)
      const q = searchParams.get('q') || ''
      if (q) params.set('q', q)
      const res = await apiRequest<{ orders: OrderRecord[] }>(
        `/api/admin/orders?${params.toString()}`
      )
      setOrders(res.orders)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Siparişler yüklenemedi.', 'error')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, searchParams, showToast])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  useEffect(() => {
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams)
      if (searchInput.trim()) next.set('q', searchInput.trim())
      else next.delete('q')
      if (next.toString() !== searchParams.toString()) {
        setSearchParams(next)
      }
    }, 280)
    return () => window.clearTimeout(t)
  }, [searchInput, searchParams, setSearchParams])

  const handleStatusChange = async (orderId: number, status: OrderStatus) => {
    setUpdatingId(orderId)
    try {
      const res = await apiRequest<{ ok: boolean; status: OrderStatus; emailsTriggered: number }>(
        `/api/admin/orders/${orderId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      )
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: res.status } : o)))
      showToast(
        res.emailsTriggered > 0
          ? `Durum "${res.status}" olarak güncellendi ve bildirim e-postası oluşturuldu.`
          : `Durum "${res.status}" olarak güncellendi.`
      )
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Durum güncellenemedi.', 'error')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">Sipariş Yönetimi</h1>
            <p className="text-xs text-[#6E655E] mt-0.5">
              Tek tıkla sipariş durumunu güncelleyin; müşteri e-postası ve işlem kaydı otomatik oluşur.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadOrders()}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white border border-[#E8E2D9] text-xs font-semibold hover:bg-[#F3EFE9] self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Yenile
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6E655E] absolute left-3.5 top-3" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Sipariş no, gönderen, alıcı veya mahalle ara..."
              aria-label="Sipariş ara"
              className="w-full h-10 pl-10 pr-3.5 rounded-full bg-white border border-[#E8E2D9] text-sm"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams)
                next.delete('status')
                setSearchParams(next)
              }}
              className={`shrink-0 h-10 px-3.5 rounded-full text-xs font-medium border ${
                !statusFilter
                  ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                  : 'bg-white text-[#1C1917] border-[#E8E2D9]'
              }`}
            >
              Tümü
            </button>
            {ORDER_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams)
                  next.set('status', st)
                  setSearchParams(next)
                }}
                className={`shrink-0 h-10 px-3.5 rounded-full text-xs font-medium border ${
                  statusFilter === st
                    ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                    : 'bg-white text-[#1C1917] border-[#E8E2D9]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="h-44 rounded-2xl bg-[#EFEAE2] animate-pulse" />
            <div className="h-44 rounded-2xl bg-[#EFEAE2] animate-pulse" />
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E8E2D9] py-14 px-6 text-center">
            <p className="font-serif text-2xl font-semibold text-[#1C1917]">Sipariş bulunamadı</p>
            <p className="text-xs text-[#6E655E] mt-1">
              Aktif filtreleri temizleyerek tüm siparişleri görebilirsiniz.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <article
                key={order.id}
                className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEAE2]">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-sm font-bold text-[#1C1917]">
                        #{order.orderNumber}
                      </span>
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          STATUS_STYLE[order.status]
                        }`}
                      >
                        {order.status}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F3EFE9] text-[#57534E]">
                        {order.paymentMethod === 'iban' ? 'Havale / EFT' : 'Kapıda Ödeme'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E655E] mt-1">
                      Sipariş: {formatDateTimeTR(order.createdAt)} · Teslimat:{' '}
                      <strong className="text-[#1C1917]">
                        {formatDateTR(order.deliveryDate)} ({order.deliverySlot})
                      </strong>
                    </p>
                  </div>

                  <div className="text-right space-y-1">
                    <p className="text-lg font-bold text-[#1C1917] tabular-nums">
                      {formatTRY(order.total)}
                    </p>
                    <p className="text-[11px] text-[#6E655E] tabular-nums">
                      Teslimat: {order.deliveryFee > 0 ? formatTRY(order.deliveryFee) : 'Ücretsiz'}
                    </p>
                    {order.couponCode && (order.discountAmount ?? 0) > 0 && (
                      <p className="text-[11px] text-emerald-800 font-medium tabular-nums">
                        Kupon ({order.couponCode}): -{formatTRY(order.discountAmount ?? 0)}
                      </p>
                    )}
                    <div className="flex items-center justify-end gap-1.5 pt-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setPrintTarget({ order, mode: 'card' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-[11px] font-medium text-[#1C1917] hover:border-[#1F3B2E]"
                      >
                        <Printer className="w-3 h-3" />
                        Kart Yazdır
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintTarget({ order, mode: 'slip' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-[11px] font-medium text-[#1C1917] hover:border-[#1F3B2E]"
                      >
                        <Printer className="w-3 h-3" />
                        Kurye Fişi
                      </button>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Sender & Recipient with WhatsApp + Call */}
                  <div className="space-y-3">
                    <div className="rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] p-3">
                      <p className="text-[11px] uppercase tracking-wider text-[#6E655E] font-semibold">
                        Gönderen
                      </p>
                      <p className="font-semibold text-[#1C1917] mt-0.5">{order.senderName}</p>
                      <p className="text-[#57534E] tabular-nums">{order.senderPhone}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <a
                          href={buildWhatsAppUrl(
                            order.senderPhone,
                            `Merhaba ${order.senderName}, #${order.orderNumber} nolu Çiçekçiw siparişiniz hakkında yazıyoruz.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#E6EFEA] text-[#1F3B2E] font-medium hover:bg-[#1F3B2E] hover:text-white transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                        <a
                          href={buildTelHref(order.senderPhone)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-[#E8E2D9] text-[#1C1917] font-medium"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Ara
                        </a>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] p-3">
                      <p className="text-[11px] uppercase tracking-wider text-[#6E655E] font-semibold">
                        Alıcı ({order.recipientType === 'self' ? 'Kendisi' : 'Başkası'})
                      </p>
                      <p className="font-semibold text-[#1C1917] mt-0.5">{order.recipientName}</p>
                      <p className="text-[#57534E] tabular-nums">{order.recipientPhone}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <a
                          href={buildWhatsAppUrl(
                            order.recipientPhone,
                            `Merhaba ${order.recipientName}, Çiçekçiw teslimatınız (#${order.orderNumber}) hakkında ulaşmak istedik.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#E6EFEA] text-[#1F3B2E] font-medium hover:bg-[#1F3B2E] hover:text-white transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                        <a
                          href={buildTelHref(order.recipientPhone)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-[#E8E2D9] text-[#1C1917] font-medium"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Ara
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Address & Notes */}
                  <div className="space-y-3">
                    <div className="rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] p-3 space-y-1">
                      <p className="text-[11px] uppercase tracking-wider text-[#6E655E] font-semibold">
                        Teslimat Adresi
                      </p>
                      <p className="text-[#1C1917] font-medium">
                        {order.neighborhood} Mah., {order.district} / {order.city}
                      </p>
                      <p className="text-[#57534E]">
                        {order.street} No:{order.buildingNo}
                        {order.apartmentNo ? ` D:${order.apartmentNo}` : ''}
                      </p>
                      {order.directions && (
                        <p className="text-[#6E655E] italic">Tarif: {order.directions}</p>
                      )}
                    </div>

                    <div className="rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] uppercase tracking-wider text-[#6E655E] font-semibold">
                          Kart Notu
                        </p>
                        {order.isAnonymous && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-[10px]">
                            İsimsiz Gönder
                          </span>
                        )}
                      </div>
                      <p className="text-[#1C1917]">
                        {order.cardNote ? `"${order.cardNote}"` : 'Kart notu yazılmadı'}
                      </p>
                      {order.orderNote && (
                        <p className="text-[#6E655E] pt-1 border-t border-[#E8E2D9]">
                          <strong>Sipariş Notu:</strong> {order.orderNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Items & Add-ons */}
                  <div className="rounded-xl bg-[#FAF8F5] border border-[#EFEAE2] p-3 space-y-2">
                    <p className="text-[11px] uppercase tracking-wider text-[#6E655E] font-semibold">
                      Sipariş İçeriği
                    </p>
                    <ul className="space-y-1.5">
                      {order.items.map((it, idx) => (
                        <li key={idx} className="space-y-0.5 text-[#1C1917]">
                          <div className="flex justify-between gap-2 font-medium">
                            <span>
                              {it.quantity}x {it.product_name}
                            </span>
                            <span className="tabular-nums shrink-0">
                              {formatTRY(it.unit_price * it.quantity)}
                            </span>
                          </div>
                          {it.item_details && (
                            <p className="text-[11px] text-[#6E655E] font-normal">
                              {it.item_details}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                    {order.addons.length > 0 && (
                      <div className="pt-2 border-t border-[#E8E2D9]">
                        <p className="text-[11px] font-semibold text-[#1F3B2E] mb-1">Ek Ürünler</p>
                        <ul className="space-y-1">
                          {order.addons.map((ad, idx) => (
                            <li key={idx} className="flex justify-between gap-2 text-[#44403C]">
                              <span>
                                + {ad.quantity}x {ad.addon_name}
                              </span>
                              <span className="tabular-nums shrink-0">
                                {formatTRY(ad.unit_price * ad.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {/* Hazırlanan Buket Fotoğrafı & Havale Dekontu */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F7F4EF] border border-[#E8E2D9] p-3 text-xs">
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] font-semibold cursor-pointer hover:bg-[#182f25]">
                      {uploadingPhotoId === order.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      {order.preparedPhotoUrl ? 'Buket Fotoğrafını Değiştir' : 'Hazır Buket Fotoğrafı Yükle'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingPhotoId === order.id}
                        onChange={(e) => void handlePreparedPhotoUpload(order.id, e)}
                        className="sr-only"
                      />
                    </label>
                    {order.preparedPhotoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setImagePreview({
                            url: order.preparedPhotoUrl!,
                            title: `#${order.orderNumber} — Hazırlanan Buket`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E8E2D9] font-medium text-[#1F3B2E]"
                      >
                        <img
                          src={order.preparedPhotoUrl}
                          alt="Hazır buket"
                          className="w-5 h-5 rounded object-cover"
                        />
                        Hazır Buketi Gör
                      </button>
                    )}
                  </div>

                  {order.receiptImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setImagePreview({
                          url: order.receiptImageUrl!,
                          title: `#${order.orderNumber} — Havale Dekontu`,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      Dekont Yüklü — İncele
                    </button>
                  )}
                </div>

                {/* One-Click Status Action Buttons */}
                <div className="pt-3 border-t border-[#EFEAE2] flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#6E655E] mr-1">
                    Tek Tıkla Durum Değiştir:
                  </span>
                  {ORDER_STATUSES.map((st) => {
                    const active = order.status === st
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={active || updatingId === order.id}
                        onClick={() => void handleStatusChange(order.id, st)}
                        className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition-colors disabled:cursor-default ${
                          active
                            ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                            : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {printTarget && (
        <PrintOrderModal
          order={printTarget.order}
          mode={printTarget.mode}
          onClose={() => setPrintTarget(null)}
        />
      )}

      {imagePreview && (
        <div
          className="cw-no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setImagePreview(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E8E2D9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFEAE2]">
              <p className="text-sm font-semibold text-[#1C1917]">{imagePreview.title}</p>
              <button
                type="button"
                onClick={() => setImagePreview(null)}
                aria-label="Kapat"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F3EFE9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#FAF8F5] flex justify-center">
              <img
                src={imagePreview.url}
                alt={imagePreview.title}
                className="max-h-[75vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
