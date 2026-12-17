export function formatTRY(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDateTR(isoOrYmd: string): string {
  if (!isoOrYmd) return ''
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd) ? `${isoOrYmd}T12:00:00Z` : isoOrYmd
  const d = new Date(normalized)
  if (Number.isNaN(d.getTime())) return isoOrYmd
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

export function formatDateTimeTR(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('0') && digits.length === 11) {
    return `90${digits.slice(1)}`
  }
  if (digits.startsWith('5') && digits.length === 10) {
    return `90${digits}`
  }
  return digits
}

export function buildWhatsAppUrl(phoneOrWhatsapp: string, text?: string): string {
  const clean = normalizeWhatsAppDigits(phoneOrWhatsapp)
  const base = `https://wa.me/${clean}`
  if (!text) return base
  return `${base}?text=${encodeURIComponent(text)}`
}

export function buildTelHref(phone: string): string {
  const cleaned = phone.replace(/[^+\d]/g, '')
  return `tel:${cleaned}`
}

export const DAY_NAMES_TR: Record<number, string> = {
  1: 'Pzt',
  2: 'Sal',
  3: 'Çar',
  4: 'Per',
  5: 'Cum',
  6: 'Cmt',
  0: 'Paz',
}

export function formatWorkingDaysSummary(days: number[]): string {
  if (days.length === 7) return 'Her gün açık'
  if (days.length === 0) return 'Kapalı'
  const ordered = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d))
  return ordered.map((d) => DAY_NAMES_TR[d]).join(', ')
}
