import { useCallback, useEffect, useState } from 'react'
import { Eye, Mail, X } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { formatDateTimeTR } from '../../lib/format'
import { AdminLayout } from './AdminLayout'

interface EmailSummary {
  id: number
  toEmail: string
  subject: string
  templateKey: string
  status: 'sent' | 'preview' | 'failed'
  errorMessage: string
  createdAt: string
}

interface EmailDetail extends EmailSummary {
  htmlBody: string
}

export function AdminEmailsPage() {
  const [smtpConfigured, setSmtpConfigured] = useState(false)
  const [emails, setEmails] = useState<EmailSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<EmailDetail | null>(null)

  const loadEmails = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{ smtpConfigured: boolean; emails: EmailSummary[] }>(
        '/api/admin/emails'
      )
      setSmtpConfigured(res.smtpConfigured)
      setEmails(res.emails)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadEmails()
  }, [loadEmails])

  const openPreview = async (id: number) => {
    const res = await apiRequest<{ email: EmailDetail }>(`/api/admin/emails/${id}`)
    setSelected(res.email)
  }

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
              E-posta Bildirimleri ve Şablon Önizlemeleri
            </h1>
            <p className="text-xs text-[#6E655E] mt-0.5">
              Sipariş durum değişikliklerinde ve teslimat sonrasında gönderilen Çiçekçiw e-postaları.
            </p>
          </div>
          <span
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
              smtpConfigured
                ? 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]'
                : 'bg-amber-50 text-amber-900 border-amber-200'
            }`}
          >
            {smtpConfigured ? 'SMTP Bağlı (Canlı Gönderim)' : 'Yerel Önizleme Modu (SMTP Bekleniyor)'}
          </span>
        </div>

        {loading ? (
          <div className="h-44 rounded-2xl bg-[#EFEAE2] animate-pulse" />
        ) : emails.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E8E2D9] py-14 px-6 text-center">
            <Mail className="w-9 h-9 text-[#1F3B2E] mx-auto mb-2 opacity-80" />
            <p className="text-sm font-medium text-[#1C1917]">Henüz gönderilmiş bildirim e-postası yok.</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#E8E2D9] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF8F5] border-b border-[#E8E2D9] text-[#6E655E]">
                    <th className="py-3 px-4 font-semibold">Tarih</th>
                    <th className="py-3 px-4 font-semibold">Alıcı</th>
                    <th className="py-3 px-4 font-semibold">Konu</th>
                    <th className="py-3 px-4 font-semibold">Durum</th>
                    <th className="py-3 px-4 font-semibold text-right">Önizleme</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE2]">
                  {emails.map((em) => (
                    <tr key={em.id}>
                      <td className="py-3 px-4 text-[#6E655E] tabular-nums whitespace-nowrap">
                        {formatDateTimeTR(em.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-[#1C1917] font-medium">{em.toEmail}</td>
                      <td className="py-3 px-4 text-[#1C1917]">{em.subject}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            em.status === 'sent'
                              ? 'bg-[#E6EFEA] text-[#1F3B2E]'
                              : em.status === 'failed'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-[#F3EFE9] text-[#57534E]'
                          }`}
                        >
                          {em.status === 'sent'
                            ? 'Gönderildi'
                            : em.status === 'failed'
                            ? 'Hata'
                            : 'Yerel Önizleme'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void openPreview(em.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#E8E2D9] hover:bg-[#F3EFE9] font-medium"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Gör
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null)
          }}
        >
          <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl bg-white border border-[#E8E2D9] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E8E2D9]">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1C1917] truncate">{selected.subject}</p>
                <p className="text-xs text-[#6E655E]">Alıcı: {selected.toEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Kapat"
                className="w-9 h-9 rounded-full hover:bg-[#F3EFE9] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <iframe
              title="E-posta tasarımı önizlemesi"
              srcDoc={selected.htmlBody}
              sandbox=""
              className="w-full flex-1 min-h-[480px] border-0 bg-[#FAF8F5]"
            />
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
