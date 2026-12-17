import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { useStore } from '../context/StoreContext'
import { apiRequest, IS_DEMO_MODE } from '../lib/api'
import type { Customer } from '../types'

export function AuthPage({ defaultMode = 'login' }: { defaultMode?: 'login' | 'register' }) {
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setCustomer, showToast } = useStore()

  const nextUrl = searchParams.get('next') || '/hesabim/siparislerim'

  // Form states
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      if (mode === 'register') {
        const res = await apiRequest<{ customer: Customer }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ firstName, lastName, phone, email, password }),
        })
        setCustomer(res.customer)
        showToast('Hesabınız oluşturuldu, hoş geldiniz!')
        navigate(nextUrl, { replace: true })
      } else {
        const res = await apiRequest<{ customer: Customer }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        setCustomer(res.customer)
        showToast('Tekrar hoş geldiniz!')
        navigate(nextUrl, { replace: true })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem tamamlanamadı.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Layout>
      <div className="max-w-md mx-auto px-4 py-10 sm:py-16">
        <div className="rounded-2xl bg-white border border-[#E8E2D9] p-6 sm:p-8 shadow-xs">
          <div className="text-center mb-6">
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
              {mode === 'login' ? 'Müşteri Girişi' : 'Hesap Oluştur'}
            </h1>
            <p className="text-sm text-[#6E655E] mt-1">
              {mode === 'login'
                ? 'Siparişlerinizi takip etmek ve hızlı sipariş vermek için giriş yapın.'
                : 'Sipariş oluşturmak için bilgilerinizi eksiksiz girin.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F3EFE9] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError(null)
              }}
              className={`h-10 rounded-full text-sm font-medium transition-colors ${
                mode === 'login' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#6E655E]'
              }`}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError(null)
              }}
              className={`h-10 rounded-full text-sm font-medium transition-colors ${
                mode === 'register' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#6E655E]'
              }`}
            >
              Kayıt Ol
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          <form key={mode} onSubmit={handleSubmit} className="space-y-4 cw-panel-reveal">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="auth-firstname" className="block text-xs font-medium text-[#1C1917] mb-1.5">
                      Ad
                    </label>
                    <input
                      id="auth-firstname"
                      type="text"
                      required
                      minLength={2}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Adınız"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-lastname" className="block text-xs font-medium text-[#1C1917] mb-1.5">
                      Soyad
                    </label>
                    <input
                      id="auth-lastname"
                      type="text"
                      required
                      minLength={2}
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Soyadınız"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm text-[#1C1917]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-medium text-[#1C1917] mb-1.5">
                    Telefon Numarası
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    required
                    minLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="05XX XXX XX XX"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm text-[#1C1917]"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#1C1917] mb-1.5">
                E-posta
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@eposta.com"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm text-[#1C1917]"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#1C1917] mb-1.5">
                Şifre
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 6 karakter"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm text-[#1C1917]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold hover:bg-[#172C22] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? mode === 'register'
                  ? 'Kaydediliyor...'
                  : 'Giriş yapılıyor...'
                : mode === 'register'
                ? 'Kayıt Ol ve Devam Et'
                : 'Giriş Yap'}
            </button>
          </form>

          {IS_DEMO_MODE && (
            <div className="mt-5 pt-5 border-t border-[#EFEAE2] space-y-3">
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D9] px-3.5 py-2.5 text-xs text-[#57534E]">
                <p className="font-semibold text-[#1C1917]">Demo Müşteri Hesabı</p>
                <p className="mt-0.5 font-mono text-[11px]">demo@cicekci.com · Demo1234!</p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setError(null)
                  setSubmitting(true)
                  try {
                    const res = await apiRequest<{ customer: Customer }>('/api/auth/login', {
                      method: 'POST',
                      body: JSON.stringify({ email: 'demo@cicekci.com', password: 'Demo1234!' }),
                    })
                    setCustomer(res.customer)
                    showToast('Demo müşteri hesabıyla giriş yapıldı!')
                    navigate(nextUrl, { replace: true })
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Demo girişi yapılamadı.')
                  } finally {
                    setSubmitting(false)
                  }
                }}
                className="w-full h-11 rounded-full border border-[#1F3B2E] text-[#1F3B2E] text-xs font-semibold hover:bg-[#E6EFEA] transition-colors disabled:opacity-60"
              >
                Tek Tıkla Demo Müşteri Girişi
              </button>
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}
