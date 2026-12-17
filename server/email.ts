import nodemailer from 'nodemailer'
import { db } from './db.js'
import { env, isSmtpConfigured } from './env.js'

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatTRY(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(amount)
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1C1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FFFFFF;border:1px solid #E8E2D9;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #EFEAE2;text-align:center;">
              <div style="display:inline-block;padding:6px 14px;border:1px solid #1F3B2E;border-radius:999px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#1F3B2E;margin-bottom:10px;">ANTALYA</div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:600;letter-spacing:0.03em;color:#1F3B2E;">Çiçekçiw</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background-color:#F3EFE9;border-top:1px solid #E8E2D9;text-align:center;font-size:12px;line-height:1.6;color:#78716C;">
              Bu e-posta Çiçekçiw Antalya online sipariş sistemi tarafından gönderilmiştir.<br />
              Sorularınız için müşteri panelinizden bize kolayca ulaşabilirsiniz.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export type OrderEmailTemplateKey =
  | 'order_received'
  | 'payment_confirmed'
  | 'preparing'
  | 'on_the_way'
  | 'delivered_review'

export interface OrderEmailContext {
  orderNumber: string
  customerName: string
  recipientName: string
  deliveryDate: string
  deliverySlot: string
  district: string
  neighborhood: string
  total: number
  paymentMethod: 'iban' | 'cash_on_delivery'
  iban?: string
  bankName?: string
  accountHolder?: string
  itemsSummary: string[]
}

export function buildOrderEmail(
  templateKey: OrderEmailTemplateKey,
  ctx: OrderEmailContext
): { subject: string; html: string } {
  const safeCustomer = escapeHtml(ctx.customerName)
  const safeOrder = escapeHtml(ctx.orderNumber)
  const safeRecipient = escapeHtml(ctx.recipientName)
  const safeDate = escapeHtml(ctx.deliveryDate)
  const safeSlot = escapeHtml(ctx.deliverySlot)
  const safeLocation = `${escapeHtml(ctx.neighborhood)}, ${escapeHtml(ctx.district)} / Antalya`

  const headings: Record<OrderEmailTemplateKey, { subject: string; headline: string; intro: string }> = {
    order_received: {
      subject: `Siparişiniz alındı (#${ctx.orderNumber}) — Çiçekçiw`,
      headline: 'Siparişiniz alındı',
      intro:
        ctx.paymentMethod === 'iban'
          ? 'Siparişinizi başarıyla aldık. Havale / EFT ödemeniz onaylandıktan sonra çiçekleriniz hazırlanmaya başlanacaktır.'
          : 'Siparişinizi başarıyla aldık. Ekibimiz belirlediğiniz teslimat zamanı için hazırlıklara başlayacaktır.',
    },
    payment_confirmed: {
      subject: `Ödemeniz onaylandı (#${ctx.orderNumber}) — Çiçekçiw`,
      headline: 'Ödemeniz onaylandı',
      intro: 'Havale / EFT ödemeniz tarafımıza ulaştı ve onaylandı. Çiçekleriniz seçtiğiniz zaman aralığı için sıraya alındı.',
    },
    preparing: {
      subject: `Çiçekleriniz hazırlanıyor (#${ctx.orderNumber}) — Çiçekçiw`,
      headline: 'Çiçekleriniz hazırlanıyor',
      intro: 'Çiçek tasarımcılarımız buketinizi en taze çiçeklerle özenle hazırlamaya başladı.',
    },
    on_the_way: {
      subject: `Çiçekleriniz yola çıktı (#${ctx.orderNumber}) — Çiçekçiw`,
      headline: 'Çiçekleriniz yola çıktı',
      intro: 'Hazırlanan aranjmanınız özel teslimat aracımızla alıcı adresine doğru yola çıktı.',
    },
    delivered_review: {
      subject: `Çiçekleriniz teslim edildi (#${ctx.orderNumber}) — Deneyiminizi paylaşın`,
      headline: 'Çiçekleriniz teslim edildi',
      intro:
        'Siparişiniz alıcısına güvenle teslim edildi. Çiçekçiw deneyiminiz hakkındaki düşünceleriniz bizim için çok değerli.',
    },
  }

  const meta = headings[templateKey]
  const itemsListHtml = ctx.itemsSummary
    .map((line) => `<li style="margin:4px 0;color:#44403C;">${escapeHtml(line)}</li>`)
    .join('')

  const ibanBlock =
    templateKey === 'order_received' && ctx.paymentMethod === 'iban' && ctx.iban
      ? `<div style="margin:20px 0;padding:18px;background-color:#F3EFE9;border:1px solid #E8E2D9;border-radius:12px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#1F3B2E;font-weight:600;margin-bottom:8px;">Havale / EFT Bilgileri</div>
          <div style="font-size:14px;line-height:1.7;color:#1C1917;">
            <strong>Banka:</strong> ${escapeHtml(ctx.bankName ?? '')}<br />
            <strong>Alıcı:</strong> ${escapeHtml(ctx.accountHolder ?? '')}<br />
            <strong>IBAN:</strong> <span style="font-family:monospace;">${escapeHtml(ctx.iban)}</span><br />
            <strong>Açıklama:</strong> #${safeOrder}
          </div>
        </div>`
      : ''

  const reviewBlock =
    templateKey === 'delivered_review'
      ? `<div style="margin:24px 0;padding:20px;background-color:#F3EFE9;border-radius:12px;text-align:center;">
          <p style="margin:0 0 12px 0;font-size:15px;color:#1C1917;font-weight:600;">Deneyiminiz nasıldı?</p>
          <p style="margin:0 0 16px 0;font-size:14px;color:#57534E;line-height:1.6;">
            Çiçeklerimizin tazeliği ve teslimat hızımız hakkında yorum bırakarak bize destek olabilirsiniz.
          </p>
          <a href="${escapeHtml(env.APP_URL)}/hesabim/siparislerim" style="display:inline-block;padding:12px 24px;background-color:#1F3B2E;color:#FAF8F5;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
            Siparişi Görüntüle ve Yorum Yap
          </a>
        </div>`
      : ''

  const bodyHtml = `
    <p style="margin:0 0 8px 0;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;color:#1F3B2E;font-weight:600;">Sipariş No: #${safeOrder}</p>
    <h1 style="margin:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:600;color:#1C1917;">${escapeHtml(meta.headline)}</h1>
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#44403C;">Merhaba ${safeCustomer},</p>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.65;color:#44403C;">${escapeHtml(meta.intro)}</p>
    ${ibanBlock}
    <div style="padding:18px;border:1px solid #E8E2D9;border-radius:12px;margin:20px 0;">
      <div style="font-size:13px;font-weight:600;color:#1C1917;margin-bottom:10px;">Sipariş Özeti</div>
      <ul style="margin:0 0 14px 0;padding-left:18px;font-size:14px;">${itemsListHtml}</ul>
      <div style="font-size:14px;line-height:1.7;color:#57534E;border-top:1px solid #EFEAE2;padding-top:12px;">
        <strong>Alıcı:</strong> ${safeRecipient}<br />
        <strong>Bölge:</strong> ${safeLocation}<br />
        <strong>Teslimat:</strong> ${safeDate} · ${safeSlot}<br />
        <strong>Toplam Tutar:</strong> <span style="color:#1C1917;font-weight:600;">${escapeHtml(formatTRY(ctx.total))}</span>
      </div>
    </div>
    ${reviewBlock}
  `

  return {
    subject: meta.subject,
    html: wrapEmailLayout(meta.headline, bodyHtml),
  }
}

export function buildAdminOtpEmail(email: string, code: string): { subject: string; html: string } {
  const bodyHtml = `
    <p style="margin:0 0 8px 0;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;color:#1F3B2E;font-weight:600;">Yönetici İlk Kurulum</p>
    <h1 style="margin:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:600;color:#1C1917;">Tek Kullanımlık Doğrulama Kodu</h1>
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#44403C;">
      <strong>${escapeHtml(email)}</strong> adresi için ilk yönetici hesabı kurulum talebi alındı.
    </p>
    <div style="margin:24px 0;padding:20px;background-color:#F3EFE9;border:1px solid #E8E2D9;border-radius:12px;text-align:center;">
      <div style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:0.25em;color:#1F3B2E;">${escapeHtml(code)}</div>
      <div style="margin-top:8px;font-size:12px;color:#78716C;">Bu kod 10 dakika boyunca geçerlidir.</div>
    </div>
    <p style="margin:0;font-size:13px;color:#78716C;line-height:1.6;">
      Bu işlemi siz başlatmadıysanız lütfen dikkate almayınız.
    </p>
  `
  return {
    subject: 'Çiçekçiw Yönetici Kurulum Doğrulama Kodu',
    html: wrapEmailLayout('Yönetici Kurulum Kodu', bodyHtml),
  }
}

export function buildPreparedPhotoEmail(ctx: {
  orderNumber: string
  customerName: string
  recipientName: string
  deliverySlot: string
  photoUrl: string
}): { subject: string; html: string } {
  const fullPhotoUrl = ctx.photoUrl.startsWith('http')
    ? ctx.photoUrl
    : `${env.APP_URL.replace(/\/$/, '')}${ctx.photoUrl}`

  const bodyHtml = `
    <p style="margin:0 0 8px 0;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;color:#1F3B2E;font-weight:600;">Sipariş No: #${escapeHtml(ctx.orderNumber)}</p>
    <h1 style="margin:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:600;color:#1C1917;">Buketiniz Hazırlandı — Yola Çıkmadan Görün</h1>
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#44403C;">Merhaba ${escapeHtml(ctx.customerName)},</p>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.65;color:#44403C;">
      <strong>${escapeHtml(ctx.recipientName)}</strong> için hazırladığımız aranjman özenle tamamlandı ve <strong>${escapeHtml(ctx.deliverySlot)}</strong> aralığında teslim edilmek üzere sıraya alındı.
    </p>
    <div style="margin:20px 0;padding:12px;background-color:#F3EFE9;border:1px solid #E8E2D9;border-radius:14px;text-align:center;">
      <img src="${escapeHtml(fullPhotoUrl)}" alt="Hazırlanan buket fotoğrafı" style="max-width:100%;max-height:360px;border-radius:10px;display:block;margin:0 auto;" />
    </div>
    <div style="text-align:center;margin-top:20px;">
      <a href="${escapeHtml(env.APP_URL)}/hesabim/siparislerim" style="display:inline-block;padding:12px 24px;background-color:#1F3B2E;color:#FAF8F5;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
        Sipariş Panelinde Görüntüle
      </a>
    </div>
  `
  return {
    subject: `Buketiniz hazırlandı (#${ctx.orderNumber}) — Yola çıkmadan görün`,
    html: wrapEmailLayout('Buketiniz Hazırlandı', bodyHtml),
  }
}

export function buildSpecialDayReminderEmail(ctx: {
  customerName: string
  personName: string
  occasion: string
  dateLabel: string
  daysLeft: number
}): { subject: string; html: string } {
  const daysText = ctx.daysLeft === 0 ? 'Bugün!' : `${ctx.daysLeft} gün kaldı`
  const bodyHtml = `
    <p style="margin:0 0 8px 0;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;color:#1F3B2E;font-weight:600;">Özel Gün Hatırlatması</p>
    <h1 style="margin:0 0 14px 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:600;color:#1C1917;">${escapeHtml(ctx.personName)} — ${escapeHtml(ctx.occasion)}</h1>
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#44403C;">Merhaba ${escapeHtml(ctx.customerName)},</p>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.65;color:#44403C;">
      Kaydettiğiniz <strong>${escapeHtml(ctx.personName)}</strong> için <strong>${escapeHtml(ctx.occasion)}</strong> tarihine (<strong>${escapeHtml(ctx.dateLabel)}</strong>) <strong>${escapeHtml(daysText)}</strong>.
    </p>
    <div style="text-align:center;margin:24px 0;">
      <a href="${escapeHtml(env.APP_URL)}/" style="display:inline-block;padding:12px 24px;background-color:#1F3B2E;color:#FAF8F5;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
        Taze Buketleri İncele
      </a>
    </div>
  `
  return {
    subject: `Hatırlatma: ${ctx.personName} (${ctx.occasion}) — ${daysText}`,
    html: wrapEmailLayout('Özel Gün Hatırlatması', bodyHtml),
  }
}

export async function sendEmail(params: {
  to: string
  subject: string
  templateKey: string
  html: string
}): Promise<{ status: 'sent' | 'preview' | 'failed'; errorMessage?: string }> {
  const now = new Date().toISOString()

  if (!isSmtpConfigured()) {
    db.prepare(`
      INSERT INTO email_logs (to_email, subject, template_key, html_body, status, error_message, created_at)
      VALUES (?, ?, ?, ?, 'preview', '', ?)
    `).run(params.to, params.subject, params.templateKey, params.html, now)
    return { status: 'preview' }
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    })

    await transporter.sendMail({
      from: env.SMTP_FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
    })

    db.prepare(`
      INSERT INTO email_logs (to_email, subject, template_key, html_body, status, error_message, created_at)
      VALUES (?, ?, ?, ?, 'sent', '', ?)
    `).run(params.to, params.subject, params.templateKey, params.html, now)
    return { status: 'sent' }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SMTP gönderim hatası'
    db.prepare(`
      INSERT INTO email_logs (to_email, subject, template_key, html_body, status, error_message, created_at)
      VALUES (?, ?, ?, ?, 'failed', ?, ?)
    `).run(params.to, params.subject, params.templateKey, params.html, message.slice(0, 300), now)
    return { status: 'failed', errorMessage: message }
  }
}
