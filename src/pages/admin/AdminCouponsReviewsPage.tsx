import React, { useCallback, useEffect, useState } from 'react'
import { Check, EyeOff, Plus, Star, Tag, Trash2 } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { formatDateTimeTR, formatTRY } from '../../lib/format'
import { AdminLayout } from './AdminLayout'

interface AdminCoupon {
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

interface AdminReview {
  id: number
  orderId: number
  orderNumber: string
  productId: number
  productName: string
  customerName: string
  rating: number
  comment: string
  isApproved: boolean
  createdAt: string
}

export function AdminCouponsReviewsPage() {
  const { showToast, refreshStorefront } = useStore()
  const [tab, setTab] = useState<'coupons' | 'reviews'>('coupons')

  const [coupons, setCoupons] = useState<AdminCoupon[]>([])
  const [reviews, setReviews] = useState<AdminReview[]>([])
  const [loading, setLoading] = useState(true)

  const [code, setCode] = useState('')
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent')
  const [discountValue, setDiscountValue] = useState('10')
  const [minOrderAmount, setMinOrderAmount] = useState('0')
  const [maxUses, setMaxUses] = useState('100')
  const [expiresAt, setExpiresAt] = useState('')
  const [savingCoupon, setSavingCoupon] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [cRes, rRes] = await Promise.all([
        apiRequest<{ coupons: AdminCoupon[] }>('/api/admin/coupons'),
        apiRequest<{ reviews: AdminReview[] }>('/api/admin/reviews'),
      ])
      setCoupons(cRes.coupons)
      setReviews(rRes.reviews)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Veriler yüklenemedi.', 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingCoupon(true)
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount || 0),
          maxUses: Number(maxUses || 100),
          expiresAt: expiresAt.trim(),
        }),
      })
      setCode('')
      setDiscountValue('10')
      setMinOrderAmount('0')
      setMaxUses('100')
      setExpiresAt('')
      showToast('Kupon oluşturuldu.')
      await loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kupon eklenemedi.', 'error')
    } finally {
      setSavingCoupon(false)
    }
  }

  const handleToggleCoupon = async (coupon: AdminCoupon) => {
    try {
      await apiRequest(`/api/admin/coupons/${coupon.id}/toggle`, {
        method: 'PATCH',
      })
      await loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Güncellenemedi.', 'error')
    }
  }

  const handleDeleteCoupon = async (id: number) => {
    try {
      await apiRequest(`/api/admin/coupons/${id}`, { method: 'DELETE' })
      showToast('Kupon silindi.', 'info')
      await loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  const handleApproveReview = async (review: AdminReview) => {
    try {
      await apiRequest(`/api/admin/reviews/${review.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ isApproved: !review.isApproved }),
      })
      showToast(
        review.isApproved ? 'Yorum gizlendi.' : 'Yorum onaylandı ve mağazada yayınlandı.'
      )
      await loadData()
      void refreshStorefront()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Güncellenemedi.', 'error')
    }
  }

  const handleDeleteReview = async (id: number) => {
    try {
      await apiRequest(`/api/admin/reviews/${id}`, { method: 'DELETE' })
      showToast('Yorum silindi.', 'info')
      await loadData()
      void refreshStorefront()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  const pendingReviewsCount = reviews.filter((r) => !r.isApproved).length

  return (
    <AdminLayout
      title="Kuponlar & Müşteri Yorumları"
      subtitle="İndirim kuponları tanımlayın ve müşteri değerlendirmelerini onaylayın."
    >
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('coupons')}
            className={`inline-flex items-center gap-1.5 h-10 px-5 rounded-full text-xs font-semibold border transition-colors ${
              tab === 'coupons'
                ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                : 'bg-white text-[#1C1917] border-[#E8E2D9]'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            İndirim Kuponları ({coupons.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('reviews')}
            className={`inline-flex items-center gap-1.5 h-10 px-5 rounded-full text-xs font-semibold border transition-colors ${
              tab === 'reviews'
                ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                : 'bg-white text-[#1C1917] border-[#E8E2D9]'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Müşteri Yorumları ({reviews.length})
            {pendingReviewsCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-400 text-[#1C1917] text-[10px]">
                {pendingReviewsCount}
              </span>
            )}
          </button>
        </div>

        {tab === 'coupons' ? (
          <div className="space-y-6">
            <form
              onSubmit={handleAddCoupon}
              className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4"
            >
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">Yeni Kupon Ekle</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="cp-code" className="block text-xs font-medium mb-1">
                    Kupon Kodu
                  </label>
                  <input
                    id="cp-code"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Örn: BAHAR15"
                    className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="cp-type" className="block text-xs font-medium mb-1">
                    İndirim Türü
                  </label>
                  <select
                    id="cp-type"
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
                    className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                  >
                    <option value="percent">Yüzde (%)</option>
                    <option value="fixed">Sabit Tutar (₺)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cp-val" className="block text-xs font-medium mb-1">
                    İndirim Değeri
                  </label>
                  <input
                    id="cp-val"
                    type="number"
                    min={1}
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="cp-min" className="block text-xs font-medium mb-1">
                    Minimum Sepet (₺)
                  </label>
                  <input
                    id="cp-min"
                    type="number"
                    min={0}
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="cp-max" className="block text-xs font-medium mb-1">
                    Kullanım Limiti
                  </label>
                  <input
                    id="cp-max"
                    type="number"
                    min={1}
                    required
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="cp-exp" className="block text-xs font-medium mb-1">
                    Son Kullanma (Opsiyonel)
                  </label>
                  <input
                    id="cp-exp"
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingCoupon}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {savingCoupon ? 'Ekleniyor...' : 'Kupon Oluştur'}
              </button>
            </form>

            {loading ? (
              <div className="h-32 rounded-2xl bg-[#EFEAE2] animate-pulse" />
            ) : (
              <div className="space-y-3">
                {coupons.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-white border border-[#E8E2D9] p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-sm text-[#1F3B2E] bg-[#EEF4F0] px-2.5 py-0.5 rounded-lg">
                          {c.code}
                        </span>
                        <span className="font-semibold text-[#1C1917]">
                          {c.discountType === 'percent'
                            ? `%${c.discountValue} İndirim`
                            : `${formatTRY(c.discountValue)} İndirim`}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            c.isActive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-stone-100 text-stone-600 border border-stone-200'
                          }`}
                        >
                          {c.isActive ? 'Aktif' : 'Pasif'}
                        </span>
                      </div>
                      <p className="text-[#57534E]">
                        Min. Sepet: {formatTRY(c.minOrderAmount)} · Kullanım: {c.usedCount} /{' '}
                        {c.maxUses}
                        {c.expiresAt ? ` · Son: ${c.expiresAt}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleCoupon(c)}
                        className="h-9 px-3.5 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] font-medium hover:border-[#1F3B2E]"
                      >
                        {c.isActive ? 'Pasife Al' : 'Aktif Et'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCoupon(c.id)}
                        aria-label="Kuponu sil"
                        className="w-9 h-9 rounded-full border border-[#E8E2D9] flex items-center justify-center text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {loading ? (
              <div className="h-32 rounded-2xl bg-[#EFEAE2] animate-pulse" />
            ) : reviews.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E8E2D9] py-12 text-center text-xs text-[#6E655E]">
                Henüz müşteri değerlendirmesi bulunmuyor.
              </div>
            ) : (
              reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-white border border-[#E8E2D9] p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4 text-xs"
                >
                  <div className="space-y-1.5 flex-1 min-w-[240px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-[#1C1917]">{r.customerName}</span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= r.rating ? 'fill-amber-400 text-amber-500' : 'text-[#D6CFC5]'
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          r.isApproved
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {r.isApproved ? 'Yayında' : 'Onay Bekliyor / Gizli'}
                      </span>
                    </div>
                    <p className="text-[#1F3B2E] font-medium">
                      {r.productName} · Sipariş #{r.orderNumber}
                    </p>
                    <p className="text-sm text-[#44403C] leading-relaxed">“{r.comment}”</p>
                    <p className="text-[#6E655E]">{formatDateTimeTR(r.createdAt)}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleApproveReview(r)}
                      className={`inline-flex items-center gap-1 h-9 px-3.5 rounded-full font-semibold border ${
                        r.isApproved
                          ? 'bg-[#FAF8F5] border-[#E8E2D9] text-[#1C1917]'
                          : 'bg-[#1F3B2E] border-[#1F3B2E] text-[#FAF8F5]'
                      }`}
                    >
                      {r.isApproved ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          Gizle
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Onayla ve Yayınla
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReview(r.id)}
                      aria-label="Yorumu sil"
                      className="w-9 h-9 rounded-full border border-[#E8E2D9] flex items-center justify-center text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
