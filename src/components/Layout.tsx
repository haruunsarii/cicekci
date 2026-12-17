import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertCircle, Flower2, PackageCheck, ShoppingBag, Sparkles, User } from 'lucide-react'
import { useStore } from '../context/StoreContext'
import { assetUrl } from '../lib/assets'
import { formatTRY } from '../lib/format'
import { CartDrawer } from './CartDrawer'

export function Layout({ children }: { children: React.ReactNode }) {
  const { storefront, customer, cartCount, cartSubtotal, setCartOpen } = useStore()
  const location = useLocation()

  const ordersDisabled = storefront && !storefront.settings.orders_enabled
  const isHome = location.pathname === '/'
  const isBuilder = location.pathname === '/buket-tasarla'
  const isOrders = location.pathname.startsWith('/hesabim/siparislerim')
  const isProfile =
    location.pathname.startsWith('/hesabim') && !location.pathname.startsWith('/hesabim/siparislerim')

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      {ordersDisabled && (
        <div
          role="status"
          className="bg-[#1C1917] text-[#FAF8F5] text-xs sm:text-sm py-2.5 px-4 text-center flex items-center justify-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{storefront.settings.orders_disabled_message || 'Şu anda online sipariş alamıyoruz.'}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#FAF8F5]/90 backdrop-blur-md border-b border-[#E8E2D9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="Çiçekçi Ana Sayfa">
            <img src={assetUrl('/logo.svg')} alt="Çiçekçi" className="h-9 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
            <Link
              to="/"
              className={`hover:text-[#1C1917] transition-colors ${
                isHome ? 'text-[#1F3B2E] font-semibold' : ''
              }`}
            >
              Çiçekler
            </Link>
            <Link
              to="/buket-tasarla"
              className={`inline-flex items-center gap-1.5 hover:text-[#1C1917] transition-colors ${
                isBuilder ? 'text-[#1F3B2E] font-semibold' : ''
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Buket Tasarla</span>
            </Link>
            <Link
              to={customer ? '/hesabim/siparislerim' : '/giris?next=/hesabim/siparislerim'}
              className={`hover:text-[#1C1917] transition-colors ${
                isOrders ? 'text-[#1F3B2E] font-semibold' : ''
              }`}
            >
              Siparişlerim
            </Link>
            <Link
              to={customer ? '/hesabim/profil' : '/giris'}
              className={`hover:text-[#1C1917] transition-colors ${
                isProfile ? 'text-[#1F3B2E] font-semibold' : ''
              }`}
            >
              {customer ? `${customer.firstName} ${customer.lastName}` : 'Giriş / Kayıt'}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Sepeti aç (${cartCount} ürün)`}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-medium hover:bg-[#172C22] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Sepet</span>
              {cartCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#FAF8F5] text-[#1F3B2E] text-xs font-bold tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-12">{children}</main>

      <footer className="hidden md:block border-t border-[#E8E2D9] bg-white/60">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E655E]">
          <div className="flex items-center gap-3">
            <span className="font-serif text-base font-semibold text-[#1C1917]">Çiçekçi</span>
            <span>·</span>
            <span>Antalya Online Çiçek Tasarım & Teslimat</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/hesabim/siparislerim" className="hover:text-[#1C1917]">
              Sipariş Takibi
            </Link>
            <Link to="/yonetim" className="hover:text-[#1C1917]">
              İşletme Girişi
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Floating Cart Pill when items exist */}
      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label="Sepeti görüntüle"
          className="md:hidden fixed right-4 bottom-20 z-30 inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] shadow-xl border border-[#2C5240] text-xs font-semibold"
        >
          <ShoppingBag className="w-4 h-4" />
          <span className="tabular-nums">{cartCount} Ürün</span>
          <span className="opacity-60">·</span>
          <span className="tabular-nums">{formatTRY(cartSubtotal)}</span>
        </button>
      )}

      {/* Mobile Fixed Bottom Bar */}
      <nav
        aria-label="Mobil alt menü"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8E2D9] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16">
          <Link
            to="/"
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              isHome ? 'text-[#1F3B2E] font-semibold' : 'text-[#6E655E]'
            }`}
          >
            <Flower2 className="w-5 h-5" />
            <span>Çiçekler</span>
          </Link>
          <Link
            to="/buket-tasarla"
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              isBuilder ? 'text-[#1F3B2E] font-semibold' : 'text-[#6E655E]'
            }`}
          >
            <Sparkles className="w-5 h-5" />
            <span>Tasarla</span>
          </Link>
          <Link
            to={customer ? '/hesabim/siparislerim' : '/giris?next=/hesabim/siparislerim'}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              isOrders ? 'text-[#1F3B2E] font-semibold' : 'text-[#6E655E]'
            }`}
          >
            <PackageCheck className="w-5 h-5" />
            <span>Siparişlerim</span>
          </Link>
          <Link
            to={customer ? '/hesabim/profil' : '/giris'}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
              isProfile ? 'text-[#1F3B2E] font-semibold' : 'text-[#6E655E]'
            }`}
          >
            <User className="w-5 h-5" />
            <span>Profil</span>
          </Link>
        </div>
      </nav>

      <CartDrawer />
    </div>
  )
}
