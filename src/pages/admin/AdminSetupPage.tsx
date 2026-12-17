import React, { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { useAdminAuth } from './AdminAuthContext'

export function AdminSetupPage() {
  const { loading, setupRequired, authenticated, refreshStatus } = useAdminAuth()
  const { showToast } = useStore()
  const navigate = useNavigate()

  const [step, setStep] = useState<'request' | 'verify'>('request')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#1F3B2E] border-t-transparent animate-spin" />
      </div>
    )
  }

  if (authenticated) return <Navigate to="/yonetim/siparisler" replace />
  if (!setupRequired) return <Navigate to="/yonetim/giris" replace />

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfoMessage(null)
    setSubmitting(true)
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/setup/request-code', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setInfoMessage(res.message)
      setStep('verify')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Doğrulama kodu gönderilemedi.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCompleteSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await apiRequest('/api/admin/setup/complete', {
        method: 'POST',
        body: JSON.stringify({ email, code, name, password }),
      })
      await refreshStatus()
      showToast('Yönetici hesabı güvenle oluşturuldu.')
      navigate('/yonetim/siparisler', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kurulum tamamlanamadı.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#E8E2D9] p-6 sm:p-8 shadow-sm space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#E6EFEA] text-[#1F3B2E] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
            Yönetim Paneli İlk Kurulum
          </h1>
          <p className="text-xs text-[#6E655E] leading-relaxed">
            İlk yönetici hesabı yalnızca sistemde tanımlı yetkili e-posta adresine gönderilen tek
            kullanımlık kod ile oluşturulabilir.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">
            {error}
          </div>
        )}
        {infoMessage && (
          <div className="rounded-xl bg-[#E6EFEA] border border-[#B7CFC3] px-4 py-3 text-xs text-[#1F3B2E]">
            {infoMessage}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div>
              <label htmlFor="setup-email" className="block text-xs font-medium mb-1.5">
                Yetkili Yönetici E-posta Adresi
              </label>
              <input
                id="setup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yonetim@cicekciw.local"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold hover:bg-[#172C22] disabled:opacity-60"
            >
              {submitting ? 'Kod Gönderiliyor...' : 'Doğrulama Kodu Gönder'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCompleteSetup} className="space-y-4">
            <div>
              <label htmlFor="setup-code" className="block text-xs font-medium mb-1">
                6 Haneli Doğrulama Kodu
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#6E655E] absolute left-3.5 top-3.5" />
                <input
                  id="setup-code"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm font-mono tracking-widest"
                />
              </div>
            </div>

            <div>
              <label htmlFor="setup-name" className="block text-xs font-medium mb-1">
                Yönetici Adı Soyadı
              </label>
              <input
                id="setup-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mağaza Yöneticisi"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>

            <div>
              <label htmlFor="setup-pw" className="block text-xs font-medium mb-1">
                Güçlü Şifre (En az 10 karakter, büyük/küçük harf ve rakam)
              </label>
              <input
                id="setup-pw"
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('request')}
                className="h-11 px-4 rounded-full border border-[#E8E2D9] text-xs font-semibold"
              >
                Geri
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 h-11 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? 'Oluşturuluyor...' : 'Kurulumu Tamamla'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
