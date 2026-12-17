import { Suspense, lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { FloralIntroOverlay } from './components/FloralIntroOverlay'
import { RouteTransitionLayer } from './components/RouteTransitionLayer'
import { StoreProvider } from './context/StoreContext'
import { AccountPage } from './pages/AccountPage'
import { AuthPage } from './pages/AuthPage'
import { BouquetBuilderPage } from './pages/BouquetBuilderPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { OrderSuccessPage } from './pages/OrderSuccessPage'
import { ProductPage } from './pages/ProductPage'

const AdminRouter = lazy(() => import('./pages/admin/AdminRouter'))

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <StoreProvider>
        <FloralIntroOverlay />
        <RouteTransitionLayer>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/buket-tasarla" element={<BouquetBuilderPage />} />
            <Route path="/urun/:slug" element={<ProductPage />} />
            <Route path="/giris" element={<AuthPage defaultMode="login" />} />
            <Route path="/kayit" element={<AuthPage defaultMode="register" />} />
            <Route path="/hesabim/*" element={<AccountPage />} />
            <Route path="/siparis" element={<CheckoutPage />} />
            <Route path="/siparis-onay/:orderNumber" element={<OrderSuccessPage />} />
            <Route
              path="/yonetim/*"
              element={
                <Suspense
                  fallback={
                    <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center">
                      <div className="w-8 h-8 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
                    </div>
                  }
                >
                  <AdminRouter />
                </Suspense>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </RouteTransitionLayer>
      </StoreProvider>
    </BrowserRouter>
  )
}

export default App
