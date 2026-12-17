import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  ExternalLink,
  Flower2,
  Gift,
  LogOut,
  Mail,
  MapPin,
  Menu,
  PackageCheck,
  RotateCcw,
  Settings,
  Shield,
  Tag,
  X,
} from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest, IS_DEMO_MODE } from '../../lib/api'
import { resetDemoDatabase } from '../../lib/demoApi'
import { useAdminAuth } from './AdminAuthContext'

const NAV_ITEMS = [
  { to: '/yonetim/ozet', label: 'Özet & Teslimat Planı', icon: BarChart3 },
  { to: '/yonetim/siparisler', label: 'Siparişler', icon: PackageCheck },
  { to: '/yonetim/urunler', label: 'Ürünler & Kategoriler', icon: Flower2 },
  { to: '/yonetim/ek-urunler', label: 'Ek Ürünler', icon: Gift },
  { to: '/yonetim/kampanyalar', label: 'Kuponlar & Yorumlar', icon: Tag },
  { to: '/yonetim/bolgeler', label: 'Teslimat Bölgeleri', icon: MapPin },
  { to: '/yonetim/ayarlar', label: 'İşletme & Bannerlar', icon: Settings },
  { to: '/yonetim/epostalar', label: 'E-posta Kayıtları', icon: Mail },
  { to: '/yonetim/guvenlik', label: '2FA & İşlem Kaydı', icon: Shield },
]

export function AdminLayout({
  children,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode
  title?: string
  subtitle?: string
  actions?: React.ReactNode
}) {
  const { loading, setupRequired, authenticated, admin, refreshStatus } = useAdminAuth()
  const { showToast, refreshStorefront, clearCart, setCustomer } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
      </div>
    )
  }

  if (setupRequired) return <Navigate to="/yonetim/kurulum" replace />
  if (!authenticated || !admin) return <Navigate to="/yonetim/giris" replace />

  const handleLogout = async () => {
    await apiRequest('/api/admin/auth/logout', { method: 'POST' })
    await refreshStatus()
    showToast('Yönetici oturumu kapatıldı.', 'info')
    navigate('/yonetim/giris', { replace: true })
  }

  const handleResetDemo = async () => {
    resetDemoDatabase()
    clearCart()
    setCustomer(null)
    await Promise.all([refreshStorefront(), refreshStatus()])
    showToast('Demo verileri başlangıç durumuna sıfırlandı.', 'info')
    navigate('/yonetim/giris', { replace: true })
  }

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-[#E8E2D9]">
        <p className="font-serif text-2xl font-semibold text-[#1F3B2E]">Çiçekçi</p>
        <p className="text-xs text-[#6E655E] mt-0.5 truncate">{admin.name}</p>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Yönetim menüsü">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = location.pathname === item.to
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#1F3B2E] text-[#FAF8F5]'
                  : 'text-[#44403C] hover:bg-[#F3EFE9] hover:text-[#1C1917]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="p-3 border-t border-[#E8E2D9] space-y-1.5">
        <Link
          to="/"
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-[#1F3B2E] hover:bg-[#F3EFE9]"
        >
          <ExternalLink className="w-4 h-4" />
          <span>Mağazayı Görüntüle</span>
        </Link>
        {IS_DEMO_MODE && (
          <button
            type="button"
            onClick={() => void handleResetDemo()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-[#6E655E] hover:bg-[#F3EFE9] hover:text-[#1C1917]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Demo Verilerini Sıfırla</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-red-700 hover:bg-red-50"
        >
          <LogOut className="w-4 h-4" />
          <span>Güvenli Çıkış</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh bg-[#FAF8F5] text-[#1C1917] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="cw-no-print hidden lg:block w-64 shrink-0 bg-white border-r border-[#E8E2D9] sticky top-0 h-dvh">
        {navContent}
      </aside>

      {/* Mobile Header */}
      <header className="cw-no-print lg:hidden sticky top-0 z-30 h-14 px-4 bg-white border-b border-[#E8E2D9] flex items-center justify-between">
        <span className="font-serif text-xl font-semibold text-[#1F3B2E]">Çiçekçi Yönetim</span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Yönetim menüsünü aç"
          className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#F3EFE9]"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="lg:hidden fixed inset-0 z-50 flex bg-black/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false)
          }}
        >
          <div className="w-72 max-w-[85vw] h-full bg-white shadow-2xl relative">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Menüyü kapat"
              className="absolute right-3 top-3 w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3EFE9]"
            >
              <X className="w-5 h-5" />
            </button>
            {navContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl">
        {(title || actions) && (
          <div className="cw-no-print flex flex-wrap items-start justify-between gap-4 mb-6">
            <div>
              {title && (
                <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">{title}</h1>
              )}
              {subtitle && <p className="text-xs text-[#6E655E] mt-1">{subtitle}</p>}
            </div>
            {actions}
          </div>
        )}
        {children}
      </main>
    </div>
  )
}
