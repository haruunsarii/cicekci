import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Lock, Smartphone } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest, IS_DEMO_MODE } from '../../lib/api'
import { useAdminAuth } from './AdminAuthContext'

export function AdminLoginPage() {
  const { loading, setupRequired, authenticated, refreshStatus } = useAdminAuth()
  const { showToast } = useStore()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pendingToken, setPendingToken] = useState<string | null>(null)
  const [totpCode, setTotpCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
      </div>
    )
  }

  if (setupRequired) return <Navigate to="/yonetim/kurulum" replace />
  if (authenticated) return <Navigate to="/yonetim/siparisler" replace />

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await apiRequest<{
        requiresTwoFactor?: boolean
        pendingToken?: string
      }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      if (res.requiresTwoFactor && res.pendingToken) {
        setPendingToken(res.pendingToken)
      } else {
        await refreshStatus()
        showToast('Yönetim paneline giriş yapıldı.')
        navigate('/yonetim/siparisler', { replace: true })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await apiRequest('/api/admin/auth/login-2fa', {
        method: 'POST',
        body: JSON.stringify({ pendingToken, code: totpCode }),
      })
      await refreshStatus()
      showToast('Doğrulama başarılı.')
      navigate('/yonetim/siparisler', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : '2FA kodu doğrulanamadı.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#E8E2D9] p-6 sm:p-8 shadow-sm space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#F3EFE9] text-[#1F3B2E] flex items-center justify-center mx-auto">
            {pendingToken ? <Smartphone className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
            {pendingToken ? '2 Faktörlü Doğrulama' : 'Çiçekçi Yönetim'}
          </h1>
          <p className="text-xs text-[#6E655E]">
            {pendingToken
              ? 'Google Authenticator uygulamanızdaki 6 haneli kodu girin.'
              : 'Yetkili işletme hesabınızla giriş yapın.'}
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {!pendingToken ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="adm-email" className="block text-xs font-medium mb-1">
                Yönetici E-posta
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
            <div>
              <label htmlFor="adm-pw" className="block text-xs font-medium mb-1">
                Şifre
              </label>
              <input
                id="adm-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold hover:bg-[#172C22] disabled:opacity-60"
            >
              {submitting ? 'Kontrol Ediliyor...' : 'Giriş Yap'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleTwoFactor} className="space-y-4">
            <div>
              <label htmlFor="adm-totp" className="block text-xs font-medium mb-1">
                6 Haneli Authenticator Kodu
              </label>
              <input
                id="adm-totp"
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full h-12 px-4 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-center font-mono text-xl tracking-[0.35em]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingToken(null)
                  setTotpCode('')
                }}
                className="h-11 px-4 rounded-full border border-[#E8E2D9] text-xs font-semibold"
              >
                Geri
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 h-11 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? 'Doğrulanıyor...' : 'Doğrula ve Gir'}
              </button>
            </div>
          </form>
        )}

        <div className="text-center pt-2 border-t border-[#EFEAE2] space-y-3">
          {IS_DEMO_MODE && !pendingToken && (
            <div className="space-y-2.5 text-left">
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D9] px-3.5 py-2.5 text-xs text-[#57534E]">
                <p className="font-semibold text-[#1C1917]">Demo Yönetici Bilgileri</p>
                <p className="mt-0.5 font-mono text-[11px]">yonetim@cicekci.com · Admin1234!</p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setError(null)
                  setSubmitting(true)
                  try {
                    await apiRequest('/api/admin/auth/login', {
                      method: 'POST',
                      body: JSON.stringify({ email: 'yonetim@cicekci.com', password: 'Admin1234!' }),
                    })
                    await refreshStatus()
                    showToast('Demo yönetim paneline giriş yapıldı.')
                    navigate('/yonetim/siparisler', { replace: true })
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Demo girişi yapılamadı.')
                  } finally {
                    setSubmitting(false)
                  }
                }}
                className="w-full h-11 rounded-full border border-[#1F3B2E] text-[#1F3B2E] text-xs font-semibold hover:bg-[#E6EFEA] transition-colors disabled:opacity-60"
              >
                Tek Tıkla Demo Yönetici Girişi
              </button>
            </div>
          )}
          <Link to="/" className="inline-block text-xs text-[#6E655E] hover:text-[#1C1917]">
            ← Mağazaya Dön
          </Link>
        </div>
      </div>
    </div>
  )
}
