import { useEffect, useState, type ChangeEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Copy, FileCheck2, Loader2, MessageCircle, Upload } from 'lucide-react'
import { Layout } from '../components/Layout'
import { useStore } from '../context/StoreContext'
import { apiRequest } from '../lib/api'
import { buildWhatsAppUrl, formatDateTR, formatTRY } from '../lib/format'
import type { OrderRecord } from '../types'

async function readReceiptFile(file: File): Promise<string> {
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

export function OrderSuccessPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>()
  const { storefront, showToast } = useStore()
  const [order, setOrder] = useState<OrderRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploadingReceipt, setUploadingReceipt] = useState(false)
  const [receiptError, setReceiptError] = useState<string | null>(null)

  const handleReceiptChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !order) return
    setReceiptError(null)
    setUploadingReceipt(true)
    try {
      const imageDataUrl = await readReceiptFile(file)
      const res = await apiRequest<{ receiptImageUrl: string }>(
        `/api/orders/my/${encodeURIComponent(order.orderNumber)}/receipt`,
        {
          method: 'POST',
          body: JSON.stringify({ imageDataUrl }),
        }
      )
      setOrder({ ...order, receiptImageUrl: res.receiptImageUrl })
      showToast('Dekontunuz başarıyla yüklendi.')
    } catch (err) {
      setReceiptError((err as Error).message)
    } finally {
      setUploadingReceipt(false)
    }
  }

  useEffect(() => {
    if (!orderNumber) return
    apiRequest<{ order: OrderRecord }>(`/api/orders/my/${encodeURIComponent(orderNumber)}`)
      .then((res) => setOrder(res.order))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [orderNumber])

  const waHref = buildWhatsAppUrl(
    storefront?.settings.whatsapp || '905550000000',
    `Merhaba, ${orderNumber ?? ''} nolu siparişimin durumunu öğrenmek istiyorum.`
  )

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="rounded-2xl bg-white border border-[#E8E2D9] p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-[#E6EFEA] text-[#1F3B2E] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1F3B2E]">
              Sipariş Numaranız #{orderNumber}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
              Siparişiniz Alındı
            </h1>
            <p className="text-sm text-[#6E655E] mt-2">
              {order?.status === 'Ödeme Bekleniyor'
                ? 'Havale / EFT ödemeniz onaylandığında çiçekleriniz hazırlanmaya başlayacaktır.'
                : 'Ekibimiz siparişinizi aldı ve seçtiğiniz zaman aralığı için hazırlıklara başlıyor.'}
            </p>
          </div>

          {!loading && order && order.paymentMethod === 'iban' && storefront && (
            <div className="rounded-xl bg-[#F3EFE9] border border-[#E8E2D9] p-4 text-left space-y-2 text-xs">
              <p className="font-semibold text-[#1F3B2E]">Havale / EFT Bilgileri</p>
              <p>
                <strong>Banka:</strong> {storefront.settings.bank_name}
              </p>
              <p>
                <strong>Alıcı:</strong> {storefront.settings.account_holder}
              </p>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <code className="font-mono bg-white px-3 py-1.5 rounded-lg border border-[#E8E2D9]">
                  {storefront.settings.iban}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(storefront.settings.iban)
                    showToast('IBAN kopyalandı.')
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#E8E2D9] font-medium"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Kopyala
                </button>
              </div>
              <p className="text-[#6E655E]">
                Açıklama kısmına <strong>#{order.orderNumber}</strong> yazmayı unutmayın.
              </p>

              <div className="pt-3 mt-2 border-t border-[#E8E2D9] space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-[#1F3B2E]" />
                    Havale Dekontu Yükle (Opsiyonel)
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1F3B2E] text-[#FAF8F5] font-medium cursor-pointer hover:bg-[#182f25] transition-colors">
                    {uploadingReceipt ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {order.receiptImageUrl ? 'Dekontu Güncelle' : 'Dekont Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingReceipt}
                      onChange={handleReceiptChange}
                      className="sr-only"
                    />
                  </label>
                </div>
                {receiptError && (
                  <p className="text-rose-700 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {receiptError}
                  </p>
                )}
                {order.receiptImageUrl && (
                  <div className="flex items-center gap-3 rounded-xl bg-white border border-[#E8E2D9] p-2.5">
                    <img
                      src={order.receiptImageUrl}
                      alt="Yüklenen havale dekontu"
                      className="w-12 h-12 rounded-lg object-cover border border-[#E8E2D9] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-emerald-800">Dekont Yüklendi</p>
                      <p className="text-[#6E655E]">
                        Mağaza ekibimiz ödemenizi hızlıca doğrulayacaktır.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {order && (
            <div className="rounded-xl border border-[#E8E2D9] p-4 text-left text-xs space-y-1.5 text-[#57534E]">
              <p>
                <strong>Alıcı:</strong> {order.recipientName} ({order.recipientPhone})
              </p>
              <p>
                <strong>Teslimat:</strong> {formatDateTR(order.deliveryDate)} · {order.deliverySlot}
              </p>
              <p>
                <strong>Bölge:</strong> {order.neighborhood}, {order.district} / Antalya
              </p>
              <p>
                <strong>Toplam:</strong>{' '}
                <span className="font-semibold text-[#1C1917] tabular-nums">
                  {formatTRY(order.total)}
                </span>
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              to="/hesabim/siparislerim"
              className="flex-1 h-11 inline-flex items-center justify-center rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
            >
              Siparişlerime Git
            </Link>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-[#1C1917] text-sm font-semibold"
            >
              <MessageCircle className="w-4 h-4 text-[#1F3B2E]" />
              WhatsApp ile Sor
            </a>
          </div>
        </div>
      </div>
    </Layout>
  )
}
