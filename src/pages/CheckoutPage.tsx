import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Copy, Lock, MapPin, ShoppingBag, Tag, X } from 'lucide-react'
import { Layout } from '../components/Layout'
import { useStore } from '../context/StoreContext'
import { apiRequest } from '../lib/api'
import { formatDateTR, formatTRY } from '../lib/format'
import type { CouponValidationResult, CustomerAddress, SlotDetail } from '../types'

const CARD_NOTE_TEMPLATES = [
  {
    label: 'Doğum Günü',
    text: 'Yeni yaşın sana sağlık, huzur ve tıpkı bu çiçekler gibi taptaze mutluluklar getirsin. İyi ki doğdun!',
  },
  {
    label: 'Sevgililer Günü',
    text: 'Seninle geçen her an bahar gibi. İyi ki hayatımdasın, seni çok seviyorum.',
  },
  {
    label: 'Yeni Doğan',
    text: 'Minik mucizenizle birlikte ömür boyu sağlık, neşe ve sevgi dolu günler dilerim. Hoş geldin bebek!',
  },
  {
    label: 'Geçmiş Olsun',
    text: 'En kısa sürede sağlığına kavuşmanı diliyorum. Aklımız ve kalbimiz seninle, geçmiş olsun.',
  },
  {
    label: 'Teşekkür',
    text: 'Zarafetin, desteğin ve güzel kalbin için gönülden teşekkür ederim.',
  },
]

interface AvailabilityResponse {
  todayDate: string
  currentTime: string
  targetDate: string
  sameDayCutoff: string
  ordersEnabled: boolean
  isWorkingDay: boolean
  isSameDay: boolean
  sameDayAllowed: boolean
  availableSlots: string[]
  slotDetails?: SlotDetail[]
  reason?: string
}

function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function CheckoutPage() {
  const {
    storefront,
    customer,
    customerLoading,
    cart,
    cartSubtotal,
    clearCart,
    showToast,
  } = useStore()
  const navigate = useNavigate()

  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new')

  const [recipientType, setRecipientType] = useState<'self' | 'other'>('other')
  const [recipientName, setRecipientName] = useState('')
  const [recipientPhone, setRecipientPhone] = useState('')

  const [district, setDistrict] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [street, setStreet] = useState('')
  const [buildingNo, setBuildingNo] = useState('')
  const [apartmentNo, setApartmentNo] = useState('')
  const [directions, setDirections] = useState('')
  const [saveAddressTitle, setSaveAddressTitle] = useState('')

  const [deliveryMode, setDeliveryMode] = useState<'today' | 'future'>('today')
  const [futureDate, setFutureDate] = useState('')
  const [deliverySlot, setDeliverySlot] = useState('')
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null)
  const [availLoading, setAvailLoading] = useState(false)

  const [cardNote, setCardNote] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [orderNote, setOrderNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'iban' | 'cash_on_delivery'>('iban')

  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResult | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [couponLoading, setCouponLoading] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Initialize today/future default based on storefront availability
  useEffect(() => {
    if (!storefront) return
    if (!storefront.today.sameDayAllowed) {
      setDeliveryMode('future')
      setFutureDate(addDaysYmd(storefront.today.date, 1))
    } else {
      setDeliveryMode('today')
      setFutureDate(addDaysYmd(storefront.today.date, 1))
    }
  }, [storefront])

  // Load saved customer addresses
  useEffect(() => {
    if (!customer) return
    apiRequest<{ addresses: CustomerAddress[] }>('/api/auth/addresses')
      .then((res) => {
        setSavedAddresses(res.addresses)
        if (res.addresses.length > 0) {
          const def = res.addresses[0]
          setSelectedAddressId(def.id)
          setDistrict(def.district)
          setNeighborhood(def.neighborhood)
          setStreet(def.street)
          setBuildingNo(def.buildingNo)
          setApartmentNo(def.apartmentNo)
          setDirections(def.directions)
        }
      })
      .catch(() => {})
  }, [customer])

  // Force paymentMethod away from cash_on_delivery if recipientType is 'other'
  useEffect(() => {
    if (recipientType === 'other' && paymentMethod === 'cash_on_delivery') {
      setPaymentMethod('iban')
    }
  }, [recipientType, paymentMethod])

  const selectedDate = useMemo(() => {
    if (!storefront) return ''
    return deliveryMode === 'today' ? storefront.today.date : futureDate
  }, [deliveryMode, futureDate, storefront])

  useEffect(() => {
    if (!selectedDate) return
    let cancelled = false
    setAvailLoading(true)
    apiRequest<AvailabilityResponse>(`/api/delivery-availability?date=${encodeURIComponent(selectedDate)}`)
      .then((res) => {
        if (cancelled) return
        setAvailability(res)
        if (!res.availableSlots.includes(deliverySlot)) {
          setDeliverySlot(res.availableSlots[0] ?? '')
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setAvailLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedDate, deliverySlot])

  const districts = useMemo(() => {
    const s = new Set<string>()
    for (const z of storefront?.zones ?? []) s.add(z.district)
    return [...s]
  }, [storefront?.zones])

  const neighborhoods = useMemo(
    () => (storefront?.zones ?? []).filter((z) => z.district === district),
    [storefront?.zones, district]
  )

  const selectedZone = useMemo(
    () =>
      (storefront?.zones ?? []).find(
        (z) => z.district === district && z.neighborhood === neighborhood
      ) ?? null,
    [storefront?.zones, district, neighborhood]
  )

  const deliveryFee = selectedZone?.delivery_fee ?? 0
  const discountAmount = appliedCoupon?.discountAmount ?? 0
  const grandTotal = Math.max(0, cartSubtotal - discountAmount) + deliveryFee

  useEffect(() => {
    if (!appliedCoupon || cartSubtotal <= 0) return
    let cancelled = false
    apiRequest<CouponValidationResult>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: appliedCoupon.code, subtotal: cartSubtotal }),
    })
      .then((res) => {
        if (!cancelled) {
          setAppliedCoupon(res)
          setCouponError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAppliedCoupon(null)
          setCouponError((err as Error).message)
        }
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartSubtotal])

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) {
      setCouponError('Lütfen bir kupon kodu girin.')
      return
    }
    setCouponError(null)
    setCouponLoading(true)
    try {
      const res = await apiRequest<CouponValidationResult>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code, subtotal: cartSubtotal }),
      })
      setAppliedCoupon(res)
      setCouponInput(res.code)
      showToast(`${res.code} kuponu uygulandı!`)
    } catch (err) {
      setAppliedCoupon(null)
      setCouponError((err as Error).message)
    } finally {
      setCouponLoading(false)
    }
  }

  const handleSelectSavedAddress = (id: number | 'new') => {
    setSelectedAddressId(id)
    if (id === 'new') {
      setDistrict('')
      setNeighborhood('')
      setStreet('')
      setBuildingNo('')
      setApartmentNo('')
      setDirections('')
      return
    }
    const found = savedAddresses.find((a) => a.id === id)
    if (found) {
      setDistrict(found.district)
      setNeighborhood(found.neighborhood)
      setStreet(found.street)
      setBuildingNo(found.buildingNo)
      setApartmentNo(found.apartmentNo)
      setDirections(found.directions)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!selectedZone) {
      setError('Lütfen Antalya içinden aktif bir ilçe ve mahalle seçiniz.')
      return
    }
    if (!deliverySlot) {
      setError('Lütfen müsait bir teslimat saat aralığı seçiniz.')
      return
    }

    setSubmitting(true)
    try {
      const res = await apiRequest<{ order: { orderNumber: string } }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          recipientType,
          recipientName: recipientType === 'other' ? recipientName : undefined,
          recipientPhone: recipientType === 'other' ? recipientPhone : undefined,
          district,
          neighborhood,
          street,
          buildingNo,
          apartmentNo,
          directions,
          saveAddressTitle: selectedAddressId === 'new' ? saveAddressTitle : '',
          deliveryDate: selectedDate,
          deliverySlot,
          cardNote,
          isAnonymous,
          orderNote,
          paymentMethod,
          couponCode: appliedCoupon?.code,
          items: cart.map((i) =>
            i.itemType === 'custom_bouquet' && i.customStems
              ? {
                  type: 'custom_bouquet',
                  quantity: i.quantity,
                  wrapStyle: i.wrapStyle ?? 'kraft',
                  ribbonStyle: i.ribbonStyle ?? 'bordo',
                  stems: i.customStems.map((s) => ({ stemId: s.stemId, count: s.count })),
                  addonIds: i.addonIds,
                }
              : {
                  type: 'product',
                  productId: i.productId,
                  quantity: i.quantity,
                  sizeLabel: i.sizeLabel,
                  addonIds: i.addonIds,
                }
          ),
        }),
      })
      clearCart()
      showToast('Siparişiniz başarıyla oluşturuldu!')
      navigate(`/siparis-onay/${res.order.orderNumber}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sipariş oluşturulamadı.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!storefront) return null

  if (!storefront.settings.orders_enabled) {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-4 py-16 text-center">
          <AlertCircle className="w-10 h-10 text-amber-700 mx-auto mb-3" />
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
            Online Siparişler Geçici Olarak Kapalı
          </h1>
          <p className="text-sm text-[#6E655E] mt-2">
            {storefront.settings.orders_disabled_message || 'Şu anda online sipariş alamıyoruz.'}
          </p>
          <Link
            to="/"
            className="inline-flex mt-6 px-6 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
          >
            Mağazaya Dön
          </Link>
        </div>
      </Layout>
    )
  }

  if (cart.length === 0) {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-4 py-16 text-center">
          <ShoppingBag className="w-10 h-10 text-[#1F3B2E] mx-auto mb-3 opacity-80" />
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">Sepetiniz Boş</h1>
          <p className="text-sm text-[#6E655E] mt-2">
            Sipariş verebilmek için önce koleksiyonumuzdan bir buket seçmelisiniz.
          </p>
          <Link
            to="/"
            className="inline-flex mt-6 px-6 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
          >
            Buketleri Keşfet
          </Link>
        </div>
      </Layout>
    )
  }

  if (!customerLoading && !customer) {
    return (
      <Layout>
        <div className="max-w-lg mx-auto px-4 py-16">
          <div className="rounded-2xl bg-white border border-[#E8E2D9] p-6 sm:p-8 text-center space-y-4">
            <Lock className="w-9 h-9 text-[#1F3B2E] mx-auto" />
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
              Sipariş İçin Giriş veya Kayıt Gerekli
            </h1>
            <p className="text-sm text-[#6E655E]">
              Sipariş durumunuzu takip edebilmeniz ve bildirim alabilmeniz için ad, soyad, telefon ve
              e-posta bilgilerinizle hızlıca kayıt olabilirsiniz.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                to="/kayit?next=/siparis"
                className="flex-1 h-11 inline-flex items-center justify-center rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
              >
                Hızlı Kayıt Ol
              </Link>
              <Link
                to="/giris?next=/siparis"
                className="flex-1 h-11 inline-flex items-center justify-center rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-[#1C1917] text-sm font-semibold"
              >
                Giriş Yap
              </Link>
            </div>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917]">
            Sipariş Oluştur
          </h1>
          <p className="text-sm text-[#6E655E] mt-1">
            Antalya içi teslimat bilgilerinizi, kart notunuzu ve ödeme yönteminizi seçin.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800"
              >
                {error}
              </div>
            )}

            {/* 1. Alıcı Seçimi */}
            <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">1. Kime Gönderiliyor?</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRecipientType('other')}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    recipientType === 'other'
                      ? 'border-[#1F3B2E] bg-[#E6EFEA]/50'
                      : 'border-[#E8E2D9] bg-[#FAF8F5]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C1917]">Başkasına Gönderiyorum</p>
                  <p className="text-xs text-[#6E655E] mt-0.5">Alıcı adı ve telefonu istenir</p>
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientType('self')}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    recipientType === 'self'
                      ? 'border-[#1F3B2E] bg-[#E6EFEA]/50'
                      : 'border-[#E8E2D9] bg-[#FAF8F5]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C1917]">Kendime Alıyorum</p>
                  <p className="text-xs text-[#6E655E] mt-0.5">Kapıda ödeme seçeneği açılır</p>
                </button>
              </div>

              {recipientType === 'other' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 cw-panel-reveal">
                  <div>
                    <label htmlFor="rec-name" className="block text-xs font-medium mb-1">
                      Alıcının Adı Soyadı
                    </label>
                    <input
                      id="rec-name"
                      required
                      minLength={2}
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Örn: Zeynep Kaya"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-phone" className="block text-xs font-medium mb-1">
                      Alıcının Telefonu
                    </label>
                    <input
                      id="rec-phone"
                      type="tel"
                      required
                      minLength={10}
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="05XX XXX XX XX"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* 2. Teslimat Adresi (Antalya) */}
            <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  2. Teslimat Adresi (Antalya)
                </h2>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F3B2E] bg-[#E6EFEA] px-3 py-1 rounded-full">
                  <MapPin className="w-3.5 h-3.5" />
                  Şehir: Antalya
                </span>
              </div>

              {savedAddresses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#6E655E]">Kayıtlı Adreslerim</p>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => handleSelectSavedAddress(addr.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-medium border text-left transition-colors ${
                          selectedAddressId === addr.id
                            ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                            : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9]'
                        }`}
                      >
                        {addr.title} ({addr.neighborhood})
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSelectSavedAddress('new')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
                        selectedAddressId === 'new'
                          ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                          : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9]'
                      }`}
                    >
                      + Yeni Adres Gir
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="chk-district" className="block text-xs font-medium mb-1">
                    İlçe (Aktif Bölgeler)
                  </label>
                  <select
                    id="chk-district"
                    required
                    value={district}
                    onChange={(e) => {
                      setSelectedAddressId('new')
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
                  <label htmlFor="chk-neighborhood" className="block text-xs font-medium mb-1">
                    Mahalle
                  </label>
                  <select
                    id="chk-neighborhood"
                    required
                    disabled={!district}
                    value={neighborhood}
                    onChange={(e) => {
                      setSelectedAddressId('new')
                      setNeighborhood(e.target.value)
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm disabled:opacity-50"
                  >
                    <option value="">Mahalle seçin</option>
                    {neighborhoods.map((z) => (
                      <option key={z.id} value={z.neighborhood}>
                        {z.neighborhood}{' '}
                        {z.delivery_fee > 0 ? `(+${formatTRY(z.delivery_fee)} teslimat)` : '(Ücretsiz)'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="chk-street" className="block text-xs font-medium mb-1">
                    Sokak / Cadde
                  </label>
                  <input
                    id="chk-street"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Örn: Tekelioğlu Cad."
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="chk-bldg" className="block text-xs font-medium mb-1">
                    Bina No
                  </label>
                  <input
                    id="chk-bldg"
                    required
                    value={buildingNo}
                    onChange={(e) => setBuildingNo(e.target.value)}
                    placeholder="Örn: 18"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="chk-apt" className="block text-xs font-medium mb-1">
                    Daire / Kat
                  </label>
                  <input
                    id="chk-apt"
                    value={apartmentNo}
                    onChange={(e) => setApartmentNo(e.target.value)}
                    placeholder="Örn: Kat 3 D:7"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="chk-dir" className="block text-xs font-medium mb-1">
                  Adres Tarifi
                </label>
                <input
                  id="chk-dir"
                  value={directions}
                  onChange={(e) => setDirections(e.target.value)}
                  placeholder="Apartman girişi, güvenlik veya tarif notu"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>

              {selectedAddressId === 'new' && (
                <div>
                  <label htmlFor="chk-save-title" className="block text-xs font-medium mb-1">
                    Bu adresi daha sonra kullanmak için kaydet (İsteğe bağlı)
                  </label>
                  <input
                    id="chk-save-title"
                    value={saveAddressTitle}
                    onChange={(e) => setSaveAddressTitle(e.target.value)}
                    placeholder="Örn: Annemin Evi (boş bırakırsanız kaydedilmez)"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  />
                </div>
              )}
            </section>

            {/* 3. Teslimat Zamanı */}
            <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">3. Teslimat Zamanı</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!storefront.today.sameDayAllowed}
                  onClick={() => setDeliveryMode('today')}
                  className={`p-4 rounded-xl border text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    deliveryMode === 'today'
                      ? 'border-[#1F3B2E] bg-[#E6EFEA]/50'
                      : 'border-[#E8E2D9] bg-[#FAF8F5]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C1917]">Bugün Teslimat</p>
                  <p className="text-xs text-[#6E655E] mt-0.5">
                    {storefront.today.sameDayAllowed
                      ? `Son sipariş saati ${storefront.settings.same_day_cutoff}`
                      : storefront.today.reason || 'Bugün için sipariş saati kapandı'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMode('future')}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    deliveryMode === 'future'
                      ? 'border-[#1F3B2E] bg-[#E6EFEA]/50'
                      : 'border-[#E8E2D9] bg-[#FAF8F5]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C1917]">İleri Tarih Seç</p>
                  <p className="text-xs text-[#6E655E] mt-0.5">İstediğiniz açık günü planlayın</p>
                </button>
              </div>

              {deliveryMode === 'future' && (
                <div className="cw-panel-reveal">
                  <label htmlFor="chk-date" className="block text-xs font-medium mb-1">
                    Teslimat Tarihi
                  </label>
                  <input
                    id="chk-date"
                    type="date"
                    required
                    min={addDaysYmd(storefront.today.date, 1)}
                    value={futureDate}
                    onChange={(e) => setFutureDate(e.target.value)}
                    className="w-full sm:w-64 h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  />
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-[#1C1917] mb-2">
                  Teslimat Saat Aralığı ({selectedDate ? formatDateTR(selectedDate) : ''})
                </p>
                {availLoading ? (
                  <p className="text-xs text-[#6E655E]">Saat aralıkları kontrol ediliyor...</p>
                ) : availability && availability.availableSlots.length === 0 ? (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                    {availability.reason || 'Seçilen tarih için uygun teslimat saat aralığı yok.'}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(availability?.slotDetails && availability.slotDetails.length > 0
                      ? availability.slotDetails
                      : (availability?.availableSlots ?? []).map((s) => ({
                          slot: s,
                          available: true,
                          remaining: null,
                          isFull: false,
                        }))
                    ).map((detail) => {
                      const isSelected = deliverySlot === detail.slot
                      const isDisabled = detail.isFull || !detail.available
                      return (
                        <button
                          key={detail.slot}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => setDeliverySlot(detail.slot)}
                          className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold border tabular-nums transition-colors inline-flex items-center gap-1.5 ${
                            isDisabled
                              ? 'bg-[#F3EFE9] text-[#9A9087] border-[#E8E2D9] cursor-not-allowed line-through'
                              : isSelected
                              ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                              : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]/50'
                          }`}
                        >
                          <span>{detail.slot}</span>
                          {detail.isFull && (
                            <span className="no-underline inline-block px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px]">
                              Dolu
                            </span>
                          )}
                          {!isDisabled &&
                            detail.remaining !== null &&
                            detail.remaining <= 3 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                                  isSelected
                                    ? 'bg-white/20 text-[#FAF8F5]'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                Son {detail.remaining} kontenjan
                              </span>
                            )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* 4. Ücretsiz Kart Notu & Sipariş Notu */}
            <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  4. Kart Notu ve Sipariş Notu
                </h2>
                <span className="text-xs font-medium text-[#1F3B2E]">Ücretsiz</span>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[#6E655E] mb-2">
                  Hazır Not Şablonları (tıklayarak ekleyin)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CARD_NOTE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setCardNote(tpl.text)}
                      className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#E8E2D9] bg-[#FAF8F5] text-[#1C1917] hover:border-[#1F3B2E] hover:text-[#1F3B2E] transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="chk-card-note" className="block text-xs font-medium mb-1">
                  Çiçek Kartına Yazılacak Mesajınız
                </label>
                <textarea
                  id="chk-card-note"
                  rows={3}
                  maxLength={400}
                  value={cardNote}
                  onChange={(e) => setCardNote(e.target.value)}
                  placeholder="Sevginizi anlatan kısa bir not..."
                  className="w-full p-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>

              {/* Canlı Pamuklu Kart Önizlemesi */}
              <div className="rounded-xl bg-[#FAF6EE] border border-[#E6DFD2] p-4 sm:p-5 text-center shadow-inner relative">
                <p className="font-serif text-[11px] tracking-[0.22em] uppercase text-[#1F3B2E]/80 mb-2">
                  Çiçekçiw Atelier
                </p>
                <p className="font-serif italic text-sm sm:text-base text-[#1C1917] leading-relaxed min-h-[2.75rem] whitespace-pre-wrap">
                  {cardNote.trim()
                    ? `“${cardNote.trim()}”`
                    : '“Kart mesajınız pamuklu kartımıza bu zarif görünümle basılacaktır.”'}
                </p>
                <p className="text-[11px] text-[#6E655E] mt-3 font-medium">
                  —{' '}
                  {isAnonymous
                    ? 'İsimsiz Gönderim'
                    : customer
                    ? `${customer.firstName} ${customer.lastName}`
                    : 'Gönderen'}
                </p>
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="w-4 h-4 accent-[#1F3B2E]"
                />
                <span className="text-sm text-[#1C1917]">
                  İsimsiz gönder (Kart üzerinde adım görünmesin)
                </span>
              </label>

              <div>
                <label htmlFor="chk-order-note" className="block text-xs font-medium mb-1">
                  Ekstra Sipariş Notu (İşletmeye özel)
                </label>
                <input
                  id="chk-order-note"
                  maxLength={400}
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="Zil çalışmıyor, teslimat öncesi aranabilir vb."
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
            </section>

            {/* 5. Ödeme Yöntemi */}
            <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">5. Ödeme Yöntemi</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('iban')}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    paymentMethod === 'iban'
                      ? 'border-[#1F3B2E] bg-[#E6EFEA]/50'
                      : 'border-[#E8E2D9] bg-[#FAF8F5]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C1917]">Havale / EFT</p>
                  <p className="text-xs text-[#6E655E] mt-0.5">
                    Siparişiniz Ödeme Bekleniyor durumunda açılır
                  </p>
                </button>

                <button
                  type="button"
                  disabled={recipientType !== 'self'}
                  onClick={() => setPaymentMethod('cash_on_delivery')}
                  className={`p-4 rounded-xl border text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                    paymentMethod === 'cash_on_delivery'
                      ? 'border-[#1F3B2E] bg-[#E6EFEA]/50'
                      : 'border-[#E8E2D9] bg-[#FAF8F5]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C1917]">Kapıda Ödeme</p>
                  <p className="text-xs text-[#6E655E] mt-0.5">
                    {recipientType === 'self'
                      ? 'Teslimat anında ödeme'
                      : 'Sadece kendinize gönderimlerde geçerlidir'}
                  </p>
                </button>
              </div>

              {paymentMethod === 'iban' && (
                <div className="rounded-xl bg-[#F3EFE9] border border-[#E8E2D9] p-4 space-y-2 text-xs cw-panel-reveal">
                  <p className="font-semibold text-[#1F3B2E]">İşletme IBAN Bilgileri</p>
                  <p className="text-[#44403C]">
                    <strong>Banka:</strong> {storefront.settings.bank_name}
                  </p>
                  <p className="text-[#44403C]">
                    <strong>Hesap Sahibi:</strong> {storefront.settings.account_holder}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <code className="font-mono bg-white px-3 py-1.5 rounded-lg border border-[#E8E2D9] text-[#1C1917]">
                      {storefront.settings.iban}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(storefront.settings.iban)
                        showToast('IBAN kopyalandı.')
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#E8E2D9] font-medium"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Kopyala
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Sağ: Sipariş Özeti */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Sipariş Özeti</h2>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => {
                const addons = item.addonIds
                  .map((id) => storefront.addons.find((a) => a.id === id))
                  .filter(Boolean)
                const unitWithAddons =
                  item.unitPrice + addons.reduce((s, a) => s + (a?.price ?? 0), 0)
                return (
                  <div key={item.key} className="flex gap-3 text-xs border-b border-[#EFEAE2] pb-3">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-12 h-14 object-contain rounded-lg bg-[#F3EFE9] p-1 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#1C1917] truncate">
                        {item.quantity}x {item.name}
                      </p>
                      {item.sizeLabel && (
                        <p className="text-[11px] font-medium text-[#1F3B2E]">
                          Boyut: {item.sizeLabel}
                        </p>
                      )}
                      {item.customDetails && (
                        <p className="text-[11px] text-[#57534E] leading-snug mt-0.5">
                          {item.customDetails}
                        </p>
                      )}
                      {addons.map((a) => (
                        <p key={a!.id} className="text-[#6E655E] truncate">
                          + {a!.name}
                        </p>
                      ))}
                      <p className="font-semibold text-[#1C1917] mt-1 tabular-nums">
                        {formatTRY(unitWithAddons * item.quantity)}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Kupon Kodu */}
            <div className="pt-2 border-t border-[#EFEAE2] space-y-2">
              <label htmlFor="chk-coupon" className="block text-xs font-medium text-[#1C1917]">
                İndirim Kuponu
              </label>
              {appliedCoupon ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs">
                  <div className="flex items-center gap-1.5 text-emerald-900 min-w-0">
                    <Tag className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-semibold">{appliedCoupon.code}</span>
                    {appliedCoupon.description && (
                      <span className="truncate text-emerald-800">· {appliedCoupon.description}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null)
                      setCouponError(null)
                    }}
                    className="p-1 text-emerald-800 hover:text-rose-700"
                    aria-label="Kuponu kaldır"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="chk-coupon"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Örn: HOSGELDIN10"
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs font-mono uppercase"
                  />
                  <button
                    type="button"
                    disabled={couponLoading}
                    onClick={handleApplyCoupon}
                    className="h-9 px-3.5 rounded-xl bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold hover:bg-[#182f25] disabled:opacity-60"
                  >
                    {couponLoading ? '...' : 'Uygula'}
                  </button>
                </div>
              )}
              {couponError && <p className="text-[11px] text-rose-700">{couponError}</p>}
            </div>

            <div className="space-y-2 text-sm pt-2 border-t border-[#EFEAE2]">
              <div className="flex justify-between text-[#6E655E]">
                <span>Ürünler Toplamı</span>
                <span className="tabular-nums">{formatTRY(cartSubtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-800 font-medium">
                  <span>Kupon İndirimi ({appliedCoupon?.code})</span>
                  <span className="tabular-nums">-{formatTRY(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6E655E]">
                <span>Teslimat Ücreti</span>
                <span className="tabular-nums">
                  {selectedZone ? (deliveryFee === 0 ? 'Ücretsiz' : formatTRY(deliveryFee)) : 'Bölge seçin'}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#1C1917] pt-2 border-t border-[#EFEAE2]">
                <span>Genel Toplam</span>
                <span className="tabular-nums">{formatTRY(grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !deliverySlot || !selectedZone}
              className="w-full h-13 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold hover:bg-[#172C22] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Sipariş Oluşturuluyor...' : 'Siparişi Onayla'}</span>
            </button>
          </aside>
        </form>
      </div>
    </Layout>
  )
}
