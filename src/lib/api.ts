import { ApiError } from './apiError'
import { demoApiRequest } from './demoApi'

export { ApiError }
export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true'

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (IS_DEMO_MODE) {
    return demoApiRequest<T>(path, options)
  }

  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  })

  const contentType = res.headers.get('content-type') ?? ''
  const data = contentType.includes('application/json') ? await res.json() : null

  if (!res.ok) {
    const msg =
      (data && typeof data.error === 'string' && data.error) ||
      'İşlem sırasında bir sorun oluştu. Lütfen tekrar deneyin.'
    throw new ApiError(msg, res.status)
  }

  return data as T
}
