import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  CalendarHeart,
  Camera,
  Copy,
  FileCheck2,
  Heart,
  Loader2,
  LogOut,
  MailCheck,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  Star,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react'
import { Layout } from '../components/Layout'
import { useStore } from '../context/StoreContext'
import { apiRequest } from '../lib/api'
import { buildWhatsAppUrl, formatDateTR, formatDateTimeTR, formatTRY } from '../lib/format'
import type {
  Customer,
  CustomerAddress,
  OrderRecord,
  OrderStatus,
  SpecialDayRecord,
} from '../types'

const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
]

const OCCASION_OPTIONS = [
  'Doğum Günü',
  'Evlilik Yıldönümü',
  'Sevgililer Günü',
  'Anneler Günü',
  'Babalar Günü',
  'Özel Gün',
]

async function readImageDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      if (!result.startsWith('data:image/')) {
        reject(new Error('Lütfen geçerli bir görsel dosyası seçin.'))
        return
      }
      resolve(result)
    }
    reader.onerror = () => reject(new Error('Dosya okunamadı.'))
    reader.readAsDataURL(file)
  })
}

function calcDaysUntil(month: number, day: number): number {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let next = new Date(now.getFullYear(), month - 1, day)
  if (next.getTime() < today.getTime()) {
    next = new Date(now.getFullYear() + 1, month - 1, day)
  }
  return Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

const STATUS_BADGE: Record<OrderStatus, string> = {
  'Yeni Sipariş': 'bg-sky-50 text-sky-900 border-sky-200',
  'Ödeme Bekleniyor': 'bg-amber-50 text-amber-900 border-amber-200',
  Hazırlanıyor: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  Yolda: 'bg-stone-100 text-stone-900 border-stone-300',
  'Teslim Edildi': 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]',
}

function OrdersTab() {
  const { storefront, showToast, refreshStorefront } = useStore()
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [uploadingReceiptOrder, setUploadingReceiptOrder] = useState<string | null>(null)
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; title: string } | null>(null)
  const [reviewOpenOrder, setReviewOpenOrder] = useState<string | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  useEffect(() => {
    if (!lightboxPhoto) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhoto(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxPhoto])

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiRequest<{ orders: OrderRecord[] }>('/api/orders/my')
      setOrders(res.orders)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Siparişler yüklenemedi.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  const handleReceiptUpload = async (
    orderNumber: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingReceiptOrder(orderNumber)
    try {
      const imageDataUrl = await readImageDataUrl(file)
      const res = await apiRequest<{ receiptImageUrl: string }>(
        `/api/orders/my/${encodeURIComponent(orderNumber)}/receipt`,
        {
          method: 'POST',
          body: JSON.stringify({ imageDataUrl }),
        }
      )
      setOrders((prev) =>
        prev.map((o) =>
          o.orderNumber === orderNumber ? { ...o, receiptImageUrl: res.receiptImageUrl } : o
        )
      )
      showToast('Havale dekontunuz yüklendi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Dekont yüklenemedi.', 'error')
    } finally {
      setUploadingReceiptOrder(null)
    }
  }

  const handleSubmitReview = async (orderNumber: string, e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewComment.trim()) {
      showToast('Lütfen kısa bir yorum yazın.', 'error')
      return
    }
    setSubmittingReview(true)
    try {
      await apiRequest(`/api/orders/my/${encodeURIComponent(orderNumber)}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment.trim() }),
      })
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === orderNumber ? { ...o, hasReview: true } : o))
      )
      setReviewOpenOrder(null)
      setReviewRating(5)
      setReviewComment('')
      showToast('Değerlendirmeniz alındı! Onay sonrası mağaza sayfasında yayınlanacaktır.')
      void refreshStorefront()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Değerlendirme gönderilemedi.', 'error')
    } finally {
      setSubmittingReview(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-36 rounded-2xl bg-[#EFEAE2] animate-pulse" />
        <div className="h-36 rounded-2xl bg-[#EFEAE2] animate-pulse" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-white border border-[#E8E2D9] p-6 text-center">
        <p className="text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="mt-4 px-5 py-2 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold"
        >
          Tekrar Dene
        </button>
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-[#E8E2D9] py-14 px-6 text-center">
        <Package className="w-10 h-10 text-[#1F3B2E] mx-auto mb-3 opacity-80" />
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Henüz siparişiniz yok</h2>
        <p className="text-sm text-[#6E655E] mt-1">
          İlk çiçek siparişinizi oluşturduğunuzda tüm durum güncellemelerini buradan takip edebilirsiniz.
        </p>
        <Link
          to="/"
          className="inline-flex mt-5 px-6 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
        >
          Çiçekleri İncele
        </Link>
      </div>
    )
  }

  const businessWhatsapp = storefront?.settings.whatsapp || '905550000000'

  return (
    <div className="space-y-4">
      {orders.map((order) => {
        const waText = `Merhaba, ${order.orderNumber} nolu siparişimin durumunu öğrenmek istiyorum.`
        const waHref = buildWhatsAppUrl(businessWhatsapp, waText)

        return (
          <article
            key={order.id}
            className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4 shadow-[0_1px_2px_rgba(28,25,23,0.03)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEAE2]">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-sm font-semibold text-[#1C1917]">
                    #{order.orderNumber}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      STATUS_BADGE[order.status]
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
                <p className="text-xs text-[#6E655E] mt-1">
                  Oluşturulma: {formatDateTimeTR(order.createdAt)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-[#1C1917] tabular-nums">
                  {formatTRY(order.total)}
                </span>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="WhatsApp ile sipariş durumunu sor"
                  aria-label={`${order.orderNumber} nolu sipariş için WhatsApp desteği`}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#E6EFEA] text-[#1F3B2E] hover:bg-[#1F3B2E] hover:text-[#FAF8F5] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                </a>
              </div>
            </div>

            {order.status === 'Ödeme Bekleniyor' && order.paymentMethod === 'iban' && storefront && (
              <div className="rounded-xl bg-[#F3EFE9] border border-[#E8E2D9] p-3.5 text-xs space-y-2">
                <p className="font-semibold text-[#1F3B2E]">Havale / EFT Ödemesi Bekleniyor</p>
                <p className="text-[#44403C]">
                  <strong>{storefront.settings.bank_name}</strong> · {storefront.settings.account_holder}
                </p>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <code className="font-mono text-xs bg-white px-2.5 py-1 rounded-lg border border-[#E8E2D9]">
                    {storefront.settings.iban}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(storefront.settings.iban)
                      showToast('IBAN kopyalandı.')
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#E8E2D9] text-[#1C1917] font-medium hover:bg-[#FAF8F5]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Kopyala
                  </button>
                </div>
                <div className="pt-2 border-t border-[#E8E2D9] flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[#44403C] flex items-center gap-1.5 font-medium">
                    <FileCheck2 className="w-3.5 h-3.5 text-[#1F3B2E]" />
                    {order.receiptImageUrl ? 'Dekont yüklendi' : 'Havale dekontu ekleyebilirsiniz'}
                  </span>
                  <div className="flex items-center gap-2">
                    {order.receiptImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxPhoto({
                            url: order.receiptImageUrl!,
                            title: `#${order.orderNumber} Havale Dekontu`,
                          })
                        }
                        className="px-3 py-1 rounded-full bg-white border border-[#E8E2D9] font-medium text-[#1C1917] hover:border-[#1F3B2E]"
                      >
                        Dekontu Gör
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1F3B2E] text-[#FAF8F5] font-medium cursor-pointer hover:bg-[#182f25]">
                      {uploadingReceiptOrder === order.orderNumber ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {order.receiptImageUrl ? 'Güncelle' : 'Dekont Yükle'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingReceiptOrder === order.orderNumber}
                        onChange={(e) => void handleReceiptUpload(order.orderNumber, e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {order.preparedPhotoUrl && (
              <div className="rounded-xl bg-[#EEF4F0] border border-[#C7DBD0] p-3.5 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        url: order.preparedPhotoUrl!,
                        title: `#${order.orderNumber} — Hazırlanan Buket Fotoğrafı`,
                      })
                    }
                    className="w-14 h-14 rounded-xl overflow-hidden border border-[#B7CFC3] bg-white shrink-0"
                  >
                    <img
                      src={order.preparedPhotoUrl}
                      alt="Hazırlanan buket"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="text-xs">
                    <p className="font-semibold text-[#1F3B2E] flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" />
                      Buketiniz Hazırlandı · Yola Çıkmadan Gör
                    </p>
                    <p className="text-[#44403C] mt-0.5">
                      Çiçekçiniz teslimat öncesi buketinizin gerçek fotoğrafını paylaştı.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxPhoto({
                      url: order.preparedPhotoUrl!,
                      title: `#${order.orderNumber} — Hazırlanan Buket Fotoğrafı`,
                    })
                  }
                  className="px-3.5 py-1.5 rounded-full bg-white border border-[#B7CFC3] text-xs font-semibold text-[#1F3B2E] hover:bg-[#1F3B2E] hover:text-white transition-colors"
                >
                  Büyük Gör
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#1C1917]">Ürünler</p>
                {order.items.map((it, idx) => (
                  <div key={idx} className="text-[#57534E]">
                    <p>
                      {it.quantity}x {it.product_name} ({formatTRY(it.unit_price)})
                    </p>
                    {it.item_details && (
                      <p className="text-[11px] text-[#6E655E] pl-2 mt-0.5">{it.item_details}</p>
                    )}
                  </div>
                ))}
                {order.addons.map((ad, idx) => (
                  <p key={idx} className="text-[#6E655E]">
                    + {ad.quantity}x {ad.addon_name} ({formatTRY(ad.unit_price)})
                  </p>
                ))}
                {order.couponCode && (order.discountAmount ?? 0) > 0 && (
                  <p className="text-emerald-800 font-medium">
                    Kupon ({order.couponCode}): -{formatTRY(order.discountAmount ?? 0)}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#1C1917]">Teslimat Bilgisi</p>
                <p className="text-[#57534E]">
                  Alıcı: {order.recipientName} ({order.recipientPhone})
                </p>
                <p className="text-[#57534E]">
                  {order.neighborhood}, {order.district} / {order.city} — {order.street} No:{' '}
                  {order.buildingNo}
                  {order.apartmentNo ? ` D:${order.apartmentNo}` : ''}
                </p>
                <p className="text-[#1F3B2E] font-medium">
                  {formatDateTR(order.deliveryDate)} · {order.deliverySlot}
                </p>
              </div>
            </div>

            {order.status === 'Teslim Edildi' && (
              <div className="pt-3 border-t border-[#EFEAE2]">
                {order.hasReview ? (
                  <p className="text-xs font-medium text-[#1F3B2E] flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    Bu sipariş için değerlendirmenizi gönderdiniz. Teşekkür ederiz!
                  </p>
                ) : reviewOpenOrder === order.orderNumber ? (
                  <form
                    onSubmit={(e) => void handleSubmitReview(order.orderNumber, e)}
                    className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D9] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#1C1917]">
                        Deneyiminizi Puanlayın
                      </p>
                      <button
                        type="button"
                        onClick={() => setReviewOpenOrder(null)}
                        className="text-xs text-[#6E655E] hover:text-[#1C1917]"
                      >
                        İptal
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          aria-label={`${star} yıldız`}
                          className="p-1"
                        >
                          <Star
                            className={`w-6 h-6 transition-colors ${
                              star <= reviewRating
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-[#D6CFC5]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={3}
                      maxLength={500}
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Buket kalitesi ve teslimat hakkındaki görüşleriniz..."
                      className="w-full p-3 rounded-xl border border-[#E8E2D9] bg-white text-xs"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="h-9 px-5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold hover:bg-[#182f25] disabled:opacity-60"
                    >
                      {submittingReview ? 'Gönderiliyor...' : 'Yorumu Gönder'}
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReviewOpenOrder(order.orderNumber)
                      setReviewRating(5)
                      setReviewComment('')
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF8F5] border border-[#E8E2D9] text-xs font-semibold text-[#1C1917] hover:border-[#1F3B2E] hover:text-[#1F3B2E] transition-colors"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-500" />
                    Siparişi Değerlendir
                  </button>
                )}
              </div>
            )}
          </article>
        )
      })}

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E8E2D9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFEAE2]">
              <p className="text-sm font-semibold text-[#1C1917] truncate">{lightboxPhoto.title}</p>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Kapat"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F3EFE9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#FAF8F5] flex items-center justify-center">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.title}
                className="max-h-[75vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AddressesTab() {
  const { storefront, showToast } = useStore()
  const [addresses, setAddresses] = useState<CustomerAddress[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

  const [title, setTitle] = useState('')
  const [district, setDistrict] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [street, setStreet] = useState('')
  const [buildingNo, setBuildingNo] = useState('')
  const [apartmentNo, setApartmentNo] = useState('')
  const [directions, setDirections] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const loadAddresses = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{ addresses: CustomerAddress[] }>('/api/auth/addresses')
      setAddresses(res.addresses)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAddresses()
  }, [loadAddresses])

  const districts = useMemo(() => {
    const set = new Set<string>()
    for (const z of storefront?.zones ?? []) set.add(z.district)
    return [...set]
  }, [storefront?.zones])

  const neighborhoods = useMemo(() => {
    return (storefront?.zones ?? []).filter((z) => z.district === district)
  }, [storefront?.zones, district])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      await apiRequest('/api/auth/addresses', {
        method: 'POST',
        body: JSON.stringify({
          title,
          district,
          neighborhood,
          street,
          buildingNo,
          apartmentNo,
          directions,
          isDefault: addresses.length === 0,
        }),
      })
      showToast('Adres kaydedildi.')
      setAdding(false)
      setTitle('')
      setDistrict('')
      setNeighborhood('')
      setStreet('')
      setBuildingNo('')
      setApartmentNo('')
      setDirections('')
      await loadAddresses()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Adres kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/auth/addresses/${id}`, { method: 'DELETE' })
      setAddresses((prev) => prev.filter((a) => a.id !== id))
      setConfirmDeleteId(null)
      showToast('Adres silindi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Kayıtlı Adreslerim</h2>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          {adding ? 'Vazgeç' : 'Yeni Adres Ekle'}
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4 cw-panel-reveal"
        >
          {formError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="addr-title" className="block text-xs font-medium mb-1">
                Adres Başlığı (örn: Ev, Ofis)
              </label>
              <input
                id="addr-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
            <div>
              <label htmlFor="addr-city" className="block text-xs font-medium mb-1">
                Şehir
              </label>
              <input
                id="addr-city"
                value="Antalya"
                disabled
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#F3EFE9] text-sm text-[#6E655E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="addr-district" className="block text-xs font-medium mb-1">
                İlçe
              </label>
              <select
                id="addr-district"
                required
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value)
                  setNeighborhood('')
                }}
                className="w-full h-11 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              >
                <option value="">İlçe seçin</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="addr-neighborhood" className="block text-xs font-medium mb-1">
                Mahalle
              </label>
              <select
                id="addr-neighborhood"
                required
                disabled={!district}
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm disabled:opacity-50"
              >
                <option value="">Mahalle seçin</option>
                {neighborhoods.map((z) => (
                  <option key={z.id} value={z.neighborhood}>
                    {z.neighborhood} {z.delivery_fee > 0 ? `(+${formatTRY(z.delivery_fee)})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label htmlFor="addr-street" className="block text-xs font-medium mb-1">
                Sokak / Cadde
              </label>
              <input
                id="addr-street"
                required
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
            <div>
              <label htmlFor="addr-building" className="block text-xs font-medium mb-1">
                Bina No
              </label>
              <input
                id="addr-building"
                required
                value={buildingNo}
                onChange={(e) => setBuildingNo(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
            <div>
              <label htmlFor="addr-apt" className="block text-xs font-medium mb-1">
                Daire No
              </label>
              <input
                id="addr-apt"
                value={apartmentNo}
                onChange={(e) => setApartmentNo(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="addr-directions" className="block text-xs font-medium mb-1">
              Adres Tarifi
            </label>
            <input
              id="addr-directions"
              value={directions}
              onChange={(e) => setDirections(e.target.value)}
              placeholder="Kapı kodu, kat bilgisi veya yakın tarif"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor...' : 'Adresi Kaydet'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="h-28 rounded-2xl bg-[#EFEAE2] animate-pulse" />
      ) : addresses.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E8E2D9] py-12 px-5 text-center">
          <MapPin className="w-8 h-8 text-[#1F3B2E] mx-auto mb-2 opacity-80" />
          <p className="text-sm font-medium text-[#1C1917]">Kayıtlı adresiniz bulunmuyor.</p>
          <p className="text-xs text-[#6E655E] mt-1">
            Antalya adreslerinizi kaydederek sipariş adımında hızlıca seçebilirsiniz.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="rounded-2xl bg-white border border-[#E8E2D9] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#1C1917]">{addr.title}</span>
                  {confirmDeleteId === addr.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(addr.id)}
                        className="px-2.5 py-1 rounded-full bg-red-600 text-white text-[11px] font-semibold"
                      >
                        Sil
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-full bg-[#F3EFE9] text-[#1C1917] text-[11px]"
                      >
                        İptal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(addr.id)}
                      aria-label={`${addr.title} adresini sil`}
                      className="text-[#6E655E] hover:text-red-700 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">
                  {addr.neighborhood} Mah., {addr.street} No:{addr.buildingNo}
                  {addr.apartmentNo ? ` Daire:${addr.apartmentNo}` : ''}
                  <br />
                  {addr.district} / Antalya
                </p>
                {addr.directions && (
                  <p className="text-[11px] text-[#6E655E] mt-1 italic">{addr.directions}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ProfileTab() {
  const { customer, setCustomer, showToast } = useStore()
  const navigate = useNavigate()

  const [firstName, setFirstName] = useState(customer?.firstName ?? '')
  const [lastName, setLastName] = useState(customer?.lastName ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [email, setEmail] = useState(customer?.email ?? '')
  const [saving, setSaving] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [pwSaving, setPwSaving] = useState(false)

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await apiRequest<{ customer: Customer }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ firstName, lastName, phone, email }),
      })
      setCustomer(res.customer)
      showToast('Profil bilgileriniz güncellendi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Güncellenemedi.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwSaving(true)
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword('')
      setNewPassword('')
      showToast('Şifreniz güncellendi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Şifre güncellenemedi.', 'error')
    } finally {
      setPwSaving(false)
    }
  }

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' })
    setCustomer(null)
    showToast('Çıkış yapıldı.', 'info')
    navigate('/')
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Profil Bilgilerim</h2>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900"
          >
            <LogOut className="w-4 h-4" />
            Çıkış Yap
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-fn" className="block text-xs font-medium mb-1">
              Ad
            </label>
            <input
              id="prof-fn"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-ln" className="block text-xs font-medium mb-1">
              Soyad
            </label>
            <input
              id="prof-ln"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium mb-1">
              Telefon
            </label>
            <input
              id="prof-phone"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-email" className="block text-xs font-medium mb-1">
              E-posta
            </label>
            <input
              id="prof-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-11 px-6 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold disabled:opacity-60"
        >
          {saving ? 'Kaydediliyor...' : 'Bilgileri Güncelle'}
        </button>
      </form>

      <form
        onSubmit={handlePasswordChange}
        className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4"
      >
        <h3 className="font-serif text-xl font-semibold text-[#1C1917]">Şifre Değiştir</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-curpw" className="block text-xs font-medium mb-1">
              Mevcut Şifre
            </label>
            <input
              id="prof-curpw"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-newpw" className="block text-xs font-medium mb-1">
              Yeni Şifre
            </label>
            <input
              id="prof-newpw"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={pwSaving}
          className="h-11 px-6 rounded-full border border-[#1F3B2E] text-[#1F3B2E] text-sm font-semibold hover:bg-[#1F3B2E] hover:text-[#FAF8F5] transition-colors disabled:opacity-60"
        >
          {pwSaving ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
        </button>
      </form>
    </div>
  )
}

function FavoritesTab() {
  const { storefront, favoriteIds, toggleFavorite } = useStore()

  const displayed = useMemo(
    () => (storefront?.products ?? []).filter((p) => favoriteIds.includes(p.id)),
    [storefront?.products, favoriteIds]
  )

  if (!storefront) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="h-60 rounded-2xl bg-[#EFEAE2] animate-pulse" />
        <div className="h-60 rounded-2xl bg-[#EFEAE2] animate-pulse" />
      </div>
    )
  }

  if (displayed.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-[#E8E2D9] py-14 px-6 text-center">
        <Heart className="w-10 h-10 text-[#1F3B2E] mx-auto mb-3 opacity-80" />
        <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
          Henüz favori buketiniz yok
        </h2>
        <p className="text-sm text-[#6E655E] mt-1">
          Beğendiğiniz buketlerin kalp ikonuna dokunarak burada saklayabilirsiniz.
        </p>
        <Link
          to="/"
          className="inline-flex mt-5 px-6 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
        >
          Koleksiyonu Keşfet
        </Link>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {displayed.map((product) => (
        <article
          key={product.id}
          className="rounded-2xl bg-white border border-[#E8E2D9] overflow-hidden flex flex-col"
        >
          <div className="relative bg-[#F3EFE9] h-52 flex items-center justify-center p-4">
            <img
              src={product.image_url}
              alt={product.name}
              className="h-44 w-auto object-contain"
            />
            <button
              type="button"
              onClick={() => void toggleFavorite(product.id)}
              aria-label="Favorilerden çıkar"
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 border border-[#E8E2D9] flex items-center justify-center text-rose-600 hover:bg-rose-50"
            >
              <Heart className="w-4 h-4 fill-current" />
            </button>
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#1C1917]">{product.name}</h3>
              <p className="text-sm font-semibold text-[#1F3B2E] mt-1 tabular-nums">
                {formatTRY(product.price)}
              </p>
            </div>
            <Link
              to={`/urun/${product.slug}`}
              className="w-full h-10 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold flex items-center justify-center hover:bg-[#182f25]"
            >
              Buketi İncele
            </Link>
          </div>
        </article>
      ))}
    </div>
  )
}

function SpecialDaysTab() {
  const { showToast } = useStore()
  const [days, setDays] = useState<SpecialDayRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [testingId, setTestingId] = useState<number | null>(null)

  const [personName, setPersonName] = useState('')
  const [occasion, setOccasion] = useState('Doğum Günü')
  const [month, setMonth] = useState('5')
  const [day, setDay] = useState('15')
  const [remindDaysBefore, setRemindDaysBefore] = useState('3')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const loadDays = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{ specialDays: SpecialDayRecord[] }>('/api/auth/special-days')
      setDays(res.specialDays)
    } catch {
      // handled silently
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDays()
  }, [loadDays])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await apiRequest('/api/auth/special-days', {
        method: 'POST',
        body: JSON.stringify({
          personName,
          occasion,
          month: Number(month),
          day: Number(day),
          remindDaysBefore: Number(remindDaysBefore || 3),
          notes,
        }),
      })
      setPersonName('')
      setOccasion('Doğum Günü')
      setMonth('5')
      setDay('15')
      setRemindDaysBefore('3')
      setNotes('')
      setAdding(false)
      showToast('Özel gün hatırlatıcısı eklendi.')
      await loadDays()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Eklenemedi.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/auth/special-days/${id}`, { method: 'DELETE' })
      setConfirmDeleteId(null)
      showToast('Özel gün silindi.', 'info')
      await loadDays()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  const handleTestReminder = async (id: number) => {
    setTestingId(id)
    try {
      await apiRequest(`/api/auth/special-days/${id}/test-reminder`, { method: 'POST' })
      showToast('Hatırlatma e-postası oluşturuldu (E-posta önizleme kaydına eklendi).')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gönderilemedi.', 'error')
    } finally {
      setTestingId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Özel Günlerim</h2>
          <p className="text-xs text-[#6E655E]">
            Sevdiklerinizin doğum günü ve yıldönümlerini kaydedin, hiçbir özel günü unutmayın.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          {adding ? 'Vazgeç' : 'Özel Gün Ekle'}
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="sd-recipient" className="block text-xs font-medium mb-1">
                Sevdiğiniz Kişinin Adı
              </label>
              <input
                id="sd-recipient"
                required
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="Örn: Ayşe Yılmaz"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
            <div>
              <label htmlFor="sd-occasion" className="block text-xs font-medium mb-1">
                Özel Gün Türü
              </label>
              <select
                id="sd-occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              >
                {OCCASION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="sd-day" className="block text-xs font-medium mb-1">
                  Gün
                </label>
                <input
                  id="sd-day"
                  type="number"
                  min={1}
                  max={31}
                  required
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="sd-month" className="block text-xs font-medium mb-1">
                  Ay
                </label>
                <select
                  id="sd-month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="w-full h-11 px-2.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                >
                  {MONTHS_TR.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="sd-remind" className="block text-xs font-medium mb-1">
                Kaç Gün Önce Hatırlatılsın
              </label>
              <input
                id="sd-remind"
                type="number"
                min={0}
                max={30}
                value={remindDaysBefore}
                onChange={(e) => setRemindDaysBefore(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
              />
            </div>
          </div>
          <div>
            <label htmlFor="sd-notes" className="block text-xs font-medium mb-1">
              Notunuz (Opsiyonel)
            </label>
            <input
              id="sd-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Örn: Pudra pembe şakayıkları çok sever"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor...' : 'Hatırlatıcıyı Kaydet'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="h-32 rounded-2xl bg-[#EFEAE2] animate-pulse" />
      ) : days.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E8E2D9] py-12 px-6 text-center">
          <CalendarHeart className="w-10 h-10 text-[#1F3B2E] mx-auto mb-3 opacity-80" />
          <p className="font-serif text-xl font-semibold text-[#1C1917]">
            Henüz kayıtlı özel gün yok
          </p>
          <p className="text-xs text-[#6E655E] mt-1">
            Doğum günü, yıldönümü veya anneler günü gibi tarihleri ekleyip geri sayımı takip edin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {days.map((d) => {
            const remaining = calcDaysUntil(d.month, d.day)
            const dateText = `${d.day} ${MONTHS_TR[d.month - 1] ?? ''}`
            return (
              <div
                key={d.id}
                className="rounded-2xl bg-white border border-[#E8E2D9] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-serif text-xl font-semibold text-[#1C1917]">
                        {d.personName} · {d.occasion}
                      </p>
                      <p className="text-xs text-[#6E655E]">
                        {d.remindDaysBefore > 0
                          ? `${d.remindDaysBefore} gün önce hatırlatılacak`
                          : 'Tam gününde hatırlatılacak'}
                      </p>
                    </div>
                    <span className="shrink-0 px-3 py-1 rounded-full text-xs font-semibold bg-[#E6EFEA] text-[#1F3B2E] border border-[#B7CFC3] tabular-nums">
                      {remaining === 0 ? 'Bugün!' : `${remaining} gün kaldı`}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#1F3B2E]">{dateText}</p>
                  {d.notes && <p className="text-xs text-[#57534E]">{d.notes}</p>}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-3 border-t border-[#EFEAE2]">
                  <div className="flex items-center gap-2">
                    <Link
                      to="/"
                      className="px-3.5 py-1.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold"
                    >
                      Buket Seç
                    </Link>
                    <button
                      type="button"
                      disabled={testingId === d.id}
                      onClick={() => void handleTestReminder(d.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E8E2D9] text-xs font-medium text-[#1C1917] hover:border-[#1F3B2E] disabled:opacity-60"
                    >
                      <MailCheck className="w-3.5 h-3.5 text-[#1F3B2E]" />
                      {testingId === d.id ? '...' : 'Hatırlatma Testi'}
                    </button>
                  </div>

                  {confirmDeleteId === d.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(d.id)}
                        className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-semibold"
                      >
                        Sil
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-full bg-[#F3EFE9] text-xs"
                      >
                        İptal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(d.id)}
                      aria-label="Özel günü sil"
                      className="p-2 rounded-full text-[#6E655E] hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function AccountPage() {
  const { customer, customerLoading } = useStore()
  const location = useLocation()

  if (customerLoading) {
    return (
      <Layout>
        <div className="max-w-5xl mx-auto px-4 py-16 flex justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
        </div>
      </Layout>
    )
  }

  if (!customer) {
    return <Navigate to={`/giris?next=${encodeURIComponent(location.pathname)}`} replace />
  }

  const tabs = [
    { to: '/hesabim/siparislerim', label: 'Siparişlerim', icon: Package },
    { to: '/hesabim/adreslerim', label: 'Adreslerim', icon: MapPin },
    { to: '/hesabim/favorilerim', label: 'Favorilerim', icon: Heart },
    { to: '/hesabim/ozel-gunlerim', label: 'Özel Günlerim', icon: CalendarHeart },
    { to: '/hesabim/profil', label: 'Profil Bilgilerim', icon: UserIcon },
  ]

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917]">
            Merhaba, {customer.firstName}
          </h1>
          <p className="text-sm text-[#6E655E] mt-1">
            Siparişlerinizi, Antalya teslimat adreslerinizi, favorilerinizi ve özel günlerinizi buradan yönetebilirsiniz.
          </p>
        </div>

        <nav className="flex items-center gap-2 overflow-x-auto pb-1" aria-label="Müşteri paneli sekmeleri">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const active = location.pathname === tab.to
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`shrink-0 inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-medium border transition-colors ${
                  active
                    ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                    : 'bg-white text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </Link>
            )
          })}
        </nav>

        <div key={location.pathname} className="cw-panel-reveal">
          <Routes>
            <Route path="siparislerim" element={<OrdersTab />} />
            <Route path="adreslerim" element={<AddressesTab />} />
            <Route path="favorilerim" element={<FavoritesTab />} />
            <Route path="ozel-gunlerim" element={<SpecialDaysTab />} />
            <Route path="profil" element={<ProfileTab />} />
            <Route path="*" element={<Navigate to="/hesabim/siparislerim" replace />} />
          </Routes>
        </div>
      </div>
    </Layout>
  )
}
