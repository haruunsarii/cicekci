import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import { formatTRY } from '../lib/format'

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    storefront,
    updateCartQuantity,
    toggleCartAddon,
    removeCartItem,
    cartSubtotal,
  } = useStore()

  useEffect(() => {
    if (!cartOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCartOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [cartOpen, setCartOpen])

  if (!cartOpen) return null

  const addons = storefront?.addons ?? []
  const ordersEnabled = storefront?.settings.orders_enabled ?? true

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false)
      }}
    >
      <div className="w-full max-w-md h-full bg-[#FAF8F5] border-l border-[#E8E2D9] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E8E2D9]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#1F3B2E]" />
            <h2 id="cart-drawer-title" className="font-serif text-2xl font-semibold text-[#1C1917]">
              Sepetim
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Sepeti kapat"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#1C1917] hover:bg-[#F3EFE9]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="w-14 h-14 rounded-full bg-[#F3EFE9] text-[#1F3B2E] flex items-center justify-center mx-auto mb-4">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="font-serif text-xl font-semibold text-[#1C1917]">Sepetiniz şu an boş</p>
              <p className="text-sm text-[#6E655E] mt-1">
                Antalya içi taze buketlerimizden birini seçerek başlayabilirsiniz.
              </p>
              <Link
                to="/"
                onClick={() => setCartOpen(false)}
                className="inline-flex items-center justify-center mt-5 px-5 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-medium hover:bg-[#172C22] transition-colors"
              >
                Buketleri Keşfet
              </Link>
            </div>
          ) : (
            cart.map((item) => {
              const selectedAddonCost = item.addonIds.reduce((sum, id) => {
                const found = addons.find((a) => a.id === id)
                return sum + (found?.price ?? 0)
              }, 0)
              const lineTotal = (item.unitPrice + selectedAddonCost) * item.quantity

              return (
                <div
                  key={item.key}
                  className="rounded-2xl bg-white border border-[#E8E2D9] p-4 space-y-3"
                >
                  <div className="flex gap-3.5 items-start">
                    <Link
                      to={item.itemType === 'custom_bouquet' ? '/buket-tasarla' : `/urun/${item.slug}`}
                      onClick={() => setCartOpen(false)}
                      className="w-20 h-24 rounded-xl bg-[#F3EFE9] p-1.5 shrink-0 flex items-center justify-center"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-contain"
                      />
                    </Link>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={item.itemType === 'custom_bouquet' ? '/buket-tasarla' : `/urun/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-sm font-semibold text-[#1C1917] hover:text-[#1F3B2E] leading-snug"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.key)}
                          aria-label={`${item.name} ürününü sepetten çıkar`}
                          className="text-[#6E655E] hover:text-red-700 p-1 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {item.sizeLabel && (
                        <p className="text-[11px] font-medium text-[#1F3B2E] mt-0.5">
                          Boyut: {item.sizeLabel}
                        </p>
                      )}
                      {item.customDetails && (
                        <p className="text-[11px] text-[#57534E] mt-1 leading-relaxed">
                          {item.customDetails}
                        </p>
                      )}
                      <p className="text-xs text-[#6E655E] mt-0.5 tabular-nums">
                        Birim: {formatTRY(item.unitPrice)}
                      </p>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center rounded-full border border-[#E8E2D9] bg-[#FAF8F5]">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                            aria-label="Adeti azalt"
                            className="w-8 h-8 flex items-center justify-center text-[#1C1917] hover:bg-[#F3EFE9] rounded-l-full"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                            aria-label="Adeti artır"
                            className="w-8 h-8 flex items-center justify-center text-[#1C1917] hover:bg-[#F3EFE9] rounded-r-full"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-[#1C1917] tabular-nums">
                          {formatTRY(lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {addons.length > 0 && (
                    <div className="pt-2.5 border-t border-[#EFEAE2]">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E655E] mb-2">
                        Yanına Ekle
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {addons.map((addon) => {
                          const active = item.addonIds.includes(addon.id)
                          return (
                            <button
                              key={addon.id}
                              type="button"
                              onClick={() => toggleCartAddon(item.key, addon.id)}
                              className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                                active
                                  ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                                  : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9] hover:border-[#1F3B2E]'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {addon.name} ({formatTRY(addon.price)})
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 bg-white border-t border-[#E8E2D9] space-y-3">
            {!ordersEnabled && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {storefront?.settings.orders_disabled_message || 'Şu anda online sipariş alamıyoruz.'}
              </p>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6E655E]">Ara Toplam</span>
              <span className="text-lg font-semibold text-[#1C1917] tabular-nums">
                {formatTRY(cartSubtotal)}
              </span>
            </div>
            <p className="text-[11px] text-[#6E655E]">
              Teslimat ücreti seçtiğiniz Antalya mahallesine göre sipariş adımında eklenir.
            </p>
            {ordersEnabled ? (
              <Link
                to="/siparis"
                onClick={() => setCartOpen(false)}
                className="w-full inline-flex items-center justify-center py-3.5 px-5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold hover:bg-[#172C22] transition-colors"
              >
                Siparişi Tamamla
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-3.5 px-5 rounded-full bg-stone-200 text-stone-500 text-sm font-semibold cursor-not-allowed"
              >
                Online Sipariş Geçici Olarak Kapalı
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
