import React, { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2, Upload } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { DAY_NAMES_TR } from '../../lib/format'
import type { Banner, StoreSettings } from '../../types'
import { AdminLayout } from './AdminLayout'

export function AdminSettingsPage() {
  const { refreshStorefront, showToast } = useStore()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [storeName, setStoreName] = useState('Çiçekçiw')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [openTime, setOpenTime] = useState('09:00')
  const [closeTime, setCloseTime] = useState('19:00')
  const [workingDays, setWorkingDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6])
  const [sameDayCutoff, setSameDayCutoff] = useState('16:00')
  const [deliverySlots, setDeliverySlots] = useState<string[]>([])
  const [slotCapacity, setSlotCapacity] = useState('0')
  const [newSlot, setNewSlot] = useState('')
  const [iban, setIban] = useState('')
  const [bankName, setBankName] = useState('')
  const [accountHolder, setAccountHolder] = useState('')
  const [ordersEnabled, setOrdersEnabled] = useState(true)
  const [ordersDisabledMessage, setOrdersDisabledMessage] = useState('Şu anda online sipariş alamıyoruz.')

  const [banners, setBanners] = useState<Banner[]>([])

  const loadSettings = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{ settings: StoreSettings; banners: Banner[] }>('/api/admin/settings')
      const s = res.settings
      setStoreName(s.store_name)
      setPhone(s.phone)
      setWhatsapp(s.whatsapp)
      setOpenTime(s.open_time)
      setCloseTime(s.close_time)
      setWorkingDays(s.working_days)
      setSameDayCutoff(s.same_day_cutoff)
      setDeliverySlots(s.delivery_slots)
      setSlotCapacity(String(s.slot_capacity ?? 0))
      setIban(s.iban)
      setBankName(s.bank_name)
      setAccountHolder(s.account_holder)
      setOrdersEnabled(s.orders_enabled)
      setOrdersDisabledMessage(s.orders_disabled_message)
      setBanners(res.banners)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          storeName,
          phone,
          whatsapp,
          openTime,
          closeTime,
          workingDays,
          sameDayCutoff,
          deliverySlots,
          slotCapacity: Math.max(0, Number(slotCapacity || 0)),
          iban,
          bankName,
          accountHolder,
          ordersEnabled,
          ordersDisabledMessage,
        }),
      })
      await refreshStorefront()
      showToast('İşletme ayarları güncellendi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ayarlar kaydedilemedi.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleBannerUpload = async (file: File) => {
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        await apiRequest('/api/admin/banners', {
          method: 'POST',
          body: JSON.stringify({
            imageDataUrl: String(reader.result),
            altText: 'Özel gün kampanya görseli',
            sortOrder: banners.length + 1,
          }),
        })
        await loadSettings()
        await refreshStorefront()
        showToast('Banner eklendi.')
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Banner yüklenemedi.', 'error')
      }
    }
    reader.readAsDataURL(file)
  }

  const handleToggleBanner = async (id: number) => {
    await apiRequest(`/api/admin/banners/${id}/toggle`, { method: 'PATCH' })
    await loadSettings()
    await refreshStorefront()
  }

  const handleDeleteBanner = async (id: number) => {
    await apiRequest(`/api/admin/banners/${id}`, { method: 'DELETE' })
    await loadSettings()
    await refreshStorefront()
    showToast('Banner kaldırıldı.', 'info')
  }

  if (loading) {
    return (
      <AdminLayout>
        <div className="h-64 rounded-2xl bg-[#EFEAE2] animate-pulse" />
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
            İşletme Ayarları & Kampanya Bannerları
          </h1>
          <p className="text-xs text-[#6E655E] mt-0.5">
            Online sipariş alımını, çalışma saatlerini, son sipariş saatini, saat aralıklarını ve IBAN bilgisini buradan yönetebilirsiniz.
          </p>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* Online Orders Master Toggle */}
          <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  Online Sipariş Durumu
                </h2>
                <p className="text-xs text-[#6E655E]">
                  Yoğunluk veya özel durumlarda online siparişleri tek tıkla geçici olarak durdurabilirsiniz.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrdersEnabled((v) => !v)}
                className={`h-10 px-5 rounded-full text-xs font-semibold border transition-colors ${
                  ordersEnabled
                    ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                    : 'bg-red-600 text-white border-red-700'
                }`}
              >
                {ordersEnabled ? 'Online Siparişler AÇIK' : 'Online Siparişler KAPALI'}
              </button>
            </div>

            <div>
              <label htmlFor="set-closed-msg" className="block text-xs font-medium mb-1">
                Kapalıyken Müşteriye Gösterilecek Mesaj
              </label>
              <input
                id="set-closed-msg"
                required
                value={ordersDisabledMessage}
                onChange={(e) => setOrdersDisabledMessage(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
          </section>

          {/* Hours, Working Days & Slots */}
          <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              Çalışma Saatleri ve Teslimat Aralıkları
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="set-open" className="block text-xs font-medium mb-1">
                  Açılış Saati
                </label>
                <input
                  id="set-open"
                  type="time"
                  required
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
              <div>
                <label htmlFor="set-close" className="block text-xs font-medium mb-1">
                  Kapanış Saati
                </label>
                <input
                  id="set-close"
                  type="time"
                  required
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
              <div>
                <label htmlFor="set-cutoff" className="block text-xs font-medium mb-1">
                  Aynı Gün Son Sipariş Saati
                </label>
                <input
                  id="set-cutoff"
                  type="time"
                  required
                  value={sameDayCutoff}
                  onChange={(e) => setSameDayCutoff(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium mb-2">Açık Çalışma Günleri</p>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                  const active = workingDays.includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setWorkingDays((prev) =>
                          active ? prev.filter((d) => d !== day) : [...prev, day]
                        )
                      }
                      className={`h-9 px-3.5 rounded-full text-xs font-semibold border ${
                        active
                          ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                          : 'bg-[#FAF8F5] text-[#6E655E] border-[#E8E2D9]'
                      }`}
                    >
                      {DAY_NAMES_TR[day]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium">Teslimat Saat Aralıkları</p>
              <div className="flex flex-wrap gap-2">
                {deliverySlots.map((slot) => (
                  <span
                    key={slot}
                    className="inline-flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-full bg-[#F3EFE9] border border-[#E8E2D9] text-xs font-medium tabular-nums"
                  >
                    <span>{slot}</span>
                    {deliverySlots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDeliverySlots((prev) => prev.filter((s) => s !== slot))}
                        className="text-[#6E655E] hover:text-red-700"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  placeholder="Örn: 18:00-21:00"
                  className="h-10 px-3.5 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newSlot.trim() && !deliverySlots.includes(newSlot.trim())) {
                      setDeliverySlots((prev) => [...prev, newSlot.trim()])
                      setNewSlot('')
                    }
                  }}
                  className="h-10 px-4 rounded-full border border-[#E8E2D9] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Aralık Ekle
                </button>
              </div>
              <div className="pt-2">
                <label htmlFor="set-slot-cap" className="block text-xs font-medium mb-1">
                  Saat Aralığı Sipariş Kotası (0 = Sınırsız)
                </label>
                <input
                  id="set-slot-cap"
                  type="number"
                  min={0}
                  max={500}
                  value={slotCapacity}
                  onChange={(e) => setSlotCapacity(e.target.value)}
                  className="w-40 h-10 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs tabular-nums"
                />
                <p className="text-[11px] text-[#6E655E] mt-1">
                  Her teslimat saat aralığı için maksimum kabul edilecek sipariş sayısını belirler.
                </p>
              </div>
            </div>
          </section>

          {/* Bank & Contact Info */}
          <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              IBAN ve İletişim Bilgileri
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-bank" className="block text-xs font-medium mb-1">
                  Banka Adı
                </label>
                <input
                  id="set-bank"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
              <div>
                <label htmlFor="set-holder" className="block text-xs font-medium mb-1">
                  Hesap Sahibi
                </label>
                <input
                  id="set-holder"
                  required
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="set-iban" className="block text-xs font-medium mb-1">
                  IBAN
                </label>
                <input
                  id="set-iban"
                  required
                  value={iban}
                  onChange={(e) => setIban(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="set-wa" className="block text-xs font-medium mb-1">
                  WhatsApp Numarası (90555...)
                </label>
                <input
                  id="set-wa"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="set-phone" className="block text-xs font-medium mb-1">
                  Telefon Numarası
                </label>
                <input
                  id="set-phone"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-11 px-7 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Kaydediliyor...' : 'Tüm Ayarları Kaydet'}
            </button>
          </section>
        </form>

        {/* Banners */}
        <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                Kampanya Bannerları (Yazısız Görseller)
              </h2>
              <p className="text-xs text-[#6E655E]">Ana sayfa üstünde kayan özel gün görselleri.</p>
            </div>
            <label className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Yeni Banner Yükle</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void handleBannerUpload(file)
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {banners.map((b) => (
              <div key={b.id} className="rounded-xl border border-[#E8E2D9] overflow-hidden bg-[#FAF8F5]">
                <img src={b.image_url} alt={b.alt_text} className="w-full aspect-[16/7] object-cover" />
                <div className="p-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => void handleToggleBanner(b.id)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border ${
                      b.is_active
                        ? 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]'
                        : 'bg-stone-100 text-stone-600 border-stone-300'
                    }`}
                  >
                    {b.is_active ? 'Aktif' : 'Pasif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteBanner(b.id)}
                    aria-label="Banner sil"
                    className="p-1.5 text-[#6E655E] hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminLayout>
  )
}
