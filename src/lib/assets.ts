export function assetUrl(path: string): string {
  if (!path || /^(https?:|data:|blob:)/.test(path)) {
    return path
  }
  const rawBase = import.meta.env.BASE_URL || '/'
  const cleanBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  if (cleanBase !== '/' && path.startsWith(cleanBase)) {
    return path
  }
  const cleanPath = path.replace(/^\/+/, '')
  return `${cleanBase}${cleanPath}`
}
