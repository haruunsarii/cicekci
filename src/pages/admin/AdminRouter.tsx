import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AdminAddonsPage } from './AdminAddonsPage'
import { AdminAuthProvider, useAdminAuth } from './AdminAuthContext'
import { AdminCouponsReviewsPage } from './AdminCouponsReviewsPage'
import { AdminDashboardPage } from './AdminDashboardPage'
import { AdminEmailsPage } from './AdminEmailsPage'
import { AdminLoginPage } from './AdminLoginPage'
import { AdminOrdersPage } from './AdminOrdersPage'
import { AdminProductsPage } from './AdminProductsPage'
import { AdminSecurityPage } from './AdminSecurityPage'
import { AdminSettingsPage } from './AdminSettingsPage'
import { AdminSetupPage } from './AdminSetupPage'
import { AdminZonesPage } from './AdminZonesPage'

function AdminProtectedGuard() {
  const { loading, setupRequired, authenticated, admin } = useAdminAuth()

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
      </div>
    )
  }

  if (setupRequired) return <Navigate to="/yonetim/kurulum" replace />
  if (!authenticated || !admin) return <Navigate to="/yonetim/giris" replace />

  return <Outlet />
}

function AdminIndexRedirect() {
  const { loading, setupRequired, authenticated } = useAdminAuth()
  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
      </div>
    )
  }
  if (setupRequired) return <Navigate to="/yonetim/kurulum" replace />
  if (!authenticated) return <Navigate to="/yonetim/giris" replace />
  return <Navigate to="/yonetim/ozet" replace />
}

export default function AdminRouter() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route index element={<AdminIndexRedirect />} />
        <Route path="kurulum" element={<AdminSetupPage />} />
        <Route path="giris" element={<AdminLoginPage />} />
        <Route element={<AdminProtectedGuard />}>
          <Route path="ozet" element={<AdminDashboardPage />} />
          <Route path="siparisler" element={<AdminOrdersPage />} />
          <Route path="urunler" element={<AdminProductsPage />} />
          <Route path="ek-urunler" element={<AdminAddonsPage />} />
          <Route path="kampanyalar" element={<AdminCouponsReviewsPage />} />
          <Route path="bolgeler" element={<AdminZonesPage />} />
          <Route path="ayarlar" element={<AdminSettingsPage />} />
          <Route path="epostalar" element={<AdminEmailsPage />} />
          <Route path="guvenlik" element={<AdminSecurityPage />} />
        </Route>
        <Route path="*" element={<AdminIndexRedirect />} />
      </Routes>
    </AdminAuthProvider>
  )
}
