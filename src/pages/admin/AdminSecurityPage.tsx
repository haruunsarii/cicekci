import React, { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, Smartphone } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { formatDateTimeTR } from '../../lib/format'
import { useAdminAuth } from './AdminAuthContext'
import { AdminLayout } from './AdminLayout'

interface AuditLogRow {
  id: number
  actorType: string
  actorName: string
  action: string
  entityType: string
  entityId: string
  detailsJson: string
  ipAddress: string
  createdAt: string
}

export function AdminSecurityPage() {
  const { admin, refreshStatus } = useAdminAuth()
  const { showToast } = useStore()

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [secretBase32, setSecretBase32] = useState<string | null>(null)
  const [setupToken, setSetupToken] = useState<string | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [disablePassword, setDisablePassword] = useState('')
  const [busy, setBusy] = useState(false)

  const [logs, setLogs] = useState<AuditLogRow[]>([])
  const [logsLoading, setLogsLoading] = useState(true)

  const loadLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const res = await apiRequest<{ logs: AuditLogRow[] }>('/api/admin/audit-logs')
      setLogs(res.logs)
    } finally {
      setLogsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  const start2FASetup = async () => {
    setBusy(true)
    try {
      const res = await apiRequest<{ qrDataUrl: string; secretBase32: string; setupToken: string }>(
        '/api/admin/auth/2fa/setup',
        { method: 'POST' }
      )
      setQrDataUrl(res.qrDataUrl)
      setSecretBase32(res.secretBase32)
      setSetupToken(res.setupToken)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'QR oluşturulamadı.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!setupToken) return
    setBusy(true)
    try {
      await apiRequest('/api/admin/auth/2fa/verify', {
        method: 'POST',
        body: JSON.stringify({ setupToken, code: verifyCode }),
      })
      setQrDataUrl(null)
      setSetupToken(null)
      setVerifyCode('')
      await refreshStatus()
      await loadLogs()
      showToast('2 Faktörlü Doğrulama aktif edildi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kod doğrulanamadı.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await apiRequest('/api/admin/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword }),
      })
      setDisablePassword('')
      await refreshStatus()
      await loadLogs()
      showToast('2 Faktörlü Doğrulama devre dışı bırakıldı.', 'info')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'İşlem başarısız.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
            Güvenlik (2FA) ve İşlem Kayıtları
          </h1>
          <p className="text-xs text-[#6E655E] mt-0.5">
            Google Authenticator koruması ve yönetici panelindeki kritik işlemlerin denetim geçmişi.
          </p>
        </div>

        {/* 2FA Card */}
        <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E6EFEA] text-[#1F3B2E] flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  2 Faktörlü Doğrulama (TOTP)
                </h2>
                <p className="text-xs text-[#6E655E]">
                  Google Authenticator veya benzeri uygulamalarla hesabınızı koruyun.
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                admin?.totpEnabled
                  ? 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              {admin?.totpEnabled ? 'Aktif' : 'Pasif'}
            </span>
          </div>

          {!admin?.totpEnabled ? (
            !qrDataUrl ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void start2FASetup()}
                className="h-11 px-5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                Authenticator Kurulumunu Başlat
              </button>
            ) : (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E8E2D9] p-5 flex flex-col sm:flex-row gap-6 items-center">
                <img
                  src={qrDataUrl}
                  alt="2FA QR Kodu"
                  className="w-44 h-44 rounded-xl bg-white p-2 border border-[#E8E2D9]"
                />
                <form onSubmit={handleVerify2FA} className="flex-1 space-y-3 w-full">
                  <p className="text-xs text-[#44403C]">
                    1. Google Authenticator uygulamasından QR kodu okutun.
                    <br />
                    2. Manuel anahtar:{' '}
                    <code className="font-mono bg-white px-2 py-0.5 rounded border border-[#E8E2D9]">
                      {secretBase32}
                    </code>
                  </p>
                  <div>
                    <label htmlFor="sec-code" className="block text-xs font-medium mb-1">
                      Uygulamadaki 6 Haneli Kodu Girin
                    </label>
                    <input
                      id="sec-code"
                      required
                      maxLength={6}
                      inputMode="numeric"
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full sm:w-52 h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-white font-mono text-base tracking-widest"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-10 px-5 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold"
                  >
                    Doğrula ve Aktifleştir
                  </button>
                </form>
              </div>
            )
          ) : (
            <form onSubmit={handleDisable2FA} className="flex flex-wrap items-end gap-3 pt-2">
              <div>
                <label htmlFor="sec-dis-pw" className="block text-xs font-medium mb-1">
                  2FA Devre Dışı Bırakmak İçin Şifreniz
                </label>
                <input
                  id="sec-dis-pw"
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  className="h-10 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-5 rounded-full border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
              >
                2FA Kapat
              </button>
            </form>
          )}
        </section>

        {/* Audit Logs */}
        <section className="space-y-3">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">İşlem Kayıtları</h2>
          {logsLoading ? (
            <div className="h-44 rounded-2xl bg-[#EFEAE2] animate-pulse" />
          ) : (
            <div className="rounded-2xl bg-white border border-[#E8E2D9] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF8F5] border-b border-[#E8E2D9] text-[#6E655E]">
                      <th className="py-3 px-4 font-semibold">Zaman</th>
                      <th className="py-3 px-4 font-semibold">Kullanıcı</th>
                      <th className="py-3 px-4 font-semibold">İşlem</th>
                      <th className="py-3 px-4 font-semibold">Kayıt</th>
                      <th className="py-3 px-4 font-semibold">Detay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE2]">
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 px-4 text-[#6E655E] tabular-nums whitespace-nowrap">
                          {formatDateTimeTR(log.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-[#1C1917]">{log.actorName}</td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-[#1F3B2E]">{log.action}</td>
                        <td className="py-2.5 px-4 text-[#57534E]">
                          {log.entityType} {log.entityId ? `#${log.entityId}` : ''}
                        </td>
                        <td className="py-2.5 px-4 text-[#6E655E] max-w-xs truncate">
                          {log.detailsJson !== '{}' ? log.detailsJson : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  )
}
