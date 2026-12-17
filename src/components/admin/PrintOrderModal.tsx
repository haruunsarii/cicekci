import { useEffect } from 'react'
import { Printer, X } from 'lucide-react'
import { formatDateTR, formatTRY } from '../../lib/format'
import type { OrderRecord } from '../../types'

interface PrintOrderModalProps {
  order: OrderRecord
  mode: 'card' | 'slip'
  onClose: () => void
}

export function PrintOrderModal({ order, mode, onClose }: PrintOrderModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E8E2D9]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cw-no-print flex items-center justify-between px-5 py-3.5 border-b border-[#EFEAE2]">
          <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
            {mode === 'card' ? 'Çiçek Kartı Önizleme' : 'Kurye Teslimat Fişi Önizleme'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F3EFE9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 bg-[#F7F4EF]">
          {mode === 'card' ? (
            <div className="cw-print-sheet bg-[#FAF6EE] border-2 border-[#D8CEBE] rounded-2xl p-8 text-center space-y-5 shadow-sm">
              <p className="font-serif text-xs tracking-[0.26em] uppercase text-[#1F3B2E]">
                ÇİÇEKÇİW ATELIER · ANTALYA
              </p>
              <div className="w-12 h-px bg-[#C7BCAA] mx-auto" />
              <p className="font-serif italic text-xl leading-relaxed text-[#1C1917] whitespace-pre-wrap min-h-[5rem] flex items-center justify-center">
                {order.cardNote
                  ? `“${order.cardNote}”`
                  : '“Güzel anılar biriktirmeniz dileğiyle…”'}
              </p>
              <div className="w-12 h-px bg-[#C7BCAA] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#1C1917]">
                  — {order.isAnonymous ? 'İsimsiz Gönderim' : order.senderName}
                </p>
                <p className="text-[11px] text-[#6E655E] font-mono">Sipariş #{order.orderNumber}</p>
              </div>
            </div>
          ) : (
            <div className="cw-print-sheet bg-white border border-[#D8CEBE] rounded-xl p-6 space-y-4 text-xs text-[#1C1917]">
              <div className="flex items-start justify-between border-b border-[#EFEAE2] pb-3">
                <div>
                  <p className="font-serif text-lg font-semibold text-[#1F3B2E]">ÇİÇEKÇİW</p>
                  <p className="text-[11px] text-[#6E655E]">Kurye Teslimat Fişi</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-sm">#{order.orderNumber}</p>
                  <p className="font-semibold text-[#1F3B2E]">
                    {formatDateTR(order.deliveryDate)} · {order.deliverySlot}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-[#FAF8F5] rounded-lg p-3 border border-[#EFEAE2]">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6E655E] font-semibold">
                    Alıcı
                  </p>
                  <p className="font-semibold text-sm mt-0.5">{order.recipientName}</p>
                  <p className="font-mono">{order.recipientPhone}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6E655E] font-semibold">
                    Gönderen
                  </p>
                  <p className="font-semibold text-sm mt-0.5">
                    {order.isAnonymous ? `${order.senderName} (Kartta İsimsiz)` : order.senderName}
                  </p>
                  <p className="font-mono">{order.senderPhone}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#6E655E] font-semibold mb-1">
                  Teslimat Adresi
                </p>
                <p className="font-medium text-sm">
                  {order.neighborhood}, {order.district} / {order.city}
                </p>
                <p>
                  {order.street} No: {order.buildingNo}
                  {order.apartmentNo ? ` Daire: ${order.apartmentNo}` : ''}
                </p>
                {order.directions && (
                  <p className="text-[#57534E] mt-1">Tarif: {order.directions}</p>
                )}
              </div>

              <div className="border-t border-[#EFEAE2] pt-3 space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-[#6E655E] font-semibold">
                  Sipariş İçeriği
                </p>
                {order.items.map((it, idx) => (
                  <p key={idx} className="font-medium">
                    {it.quantity}x {it.product_name}
                    {it.item_details ? ` (${it.item_details})` : ''}
                  </p>
                ))}
                {order.addons.map((ad, idx) => (
                  <p key={idx} className="text-[#57534E]">
                    + {ad.quantity}x {ad.addon_name}
                  </p>
                ))}
                {order.orderNote && (
                  <p className="mt-2 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 text-amber-900">
                    Sipariş Notu: {order.orderNote}
                  </p>
                )}
              </div>

              <div className="border-t border-[#EFEAE2] pt-3 flex items-center justify-between font-semibold">
                <span>
                  Ödeme:{' '}
                  {order.paymentMethod === 'cash_on_delivery'
                    ? 'Kapıda Ödeme (Tahsil Edilecek)'
                    : 'Havale / EFT'}
                </span>
                <span className="text-sm tabular-nums">{formatTRY(order.total)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="cw-no-print flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[#EFEAE2] bg-white">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-full border border-[#E8E2D9] text-xs font-medium text-[#1C1917]"
          >
            Kapat
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold hover:bg-[#182f25]"
          >
            <Printer className="w-4 h-4" />
            Yazdır
          </button>
        </div>
      </div>
    </div>
  )
}
