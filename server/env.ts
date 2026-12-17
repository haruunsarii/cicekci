import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  DATABASE_PATH: z.string().min(1).default('./data/cicekciw.sqlite'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET en az 32 karakter olmalıdır'),
  ADMIN_SETUP_EMAIL: z.string().email('ADMIN_SETUP_EMAIL geçerli bir e-posta olmalıdır'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().optional().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .default('false')
    .transform((v) => ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase())),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default('Çiçekçiw <siparis@cicekciw.com>'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const missingOrInvalid = parsed.error.issues.map((i) => i.path.join('.')).join(', ')
  throw new Error(`Eksik veya geçersiz ortam değişkenleri: ${missingOrInvalid}`)
}

export const env = parsed.data

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST.trim() && env.SMTP_USER.trim() && env.SMTP_PASS.trim())
}
