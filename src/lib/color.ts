function parseHex(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim()
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 243, g: 239, b: 233 }
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

function mixColors(
  c1: { r: number; g: number; b: number },
  c2: { r: number; g: number; b: number },
  weight: number
): string {
  const r = c1.r * (1 - weight) + c2.r * weight
  const g = c1.g * (1 - weight) + c2.g * weight
  const b = c1.b * (1 - weight) + c2.b * weight
  return rgbToHex(r, g, b)
}

function relativeLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const toLinear = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

export interface ProductColorTheme {
  isDark: boolean
  baseHex: string
  radialCenterHex: string
  radialEdgeHex: string
  textColor: string
  mutedTextColor: string
  surfaceBg: string
  surfaceBorder: string
  ringColor: string
  podiumColor: string
  buttonBg: string
  buttonText: string
  buttonHoverBg: string
  petalColors: string[]
}

export function getContrastTheme(hexColor: string): ProductColorTheme {
  const rgb = parseHex(hexColor)
  const lum = relativeLuminance(rgb)
  // Threshold tuned so mid-dark saturated hues (#C84B61, #C86452, #5B1220, #3E4F46) get crisp light ink,
  // while pastel/light hues (#E8C4CC, #E9E2D6, #D8E4DC, #A8C4DC) get deep charcoal ink.
  const isDark = lum < 0.34

  const white = { r: 255, g: 255, b: 255 }
  const deepInk = { r: 24, g: 20, b: 18 }

  const radialCenterHex = isDark
    ? mixColors(rgb, white, 0.16)
    : mixColors(rgb, white, 0.42)

  const radialEdgeHex = isDark
    ? mixColors(rgb, deepInk, 0.42)
    : mixColors(rgb, deepInk, 0.1)

  const petalColors = isDark
    ? [
        mixColors(rgb, white, 0.32),
        mixColors(rgb, white, 0.52),
        mixColors(rgb, white, 0.18),
      ]
    : [
        mixColors(rgb, deepInk, 0.18),
        mixColors(rgb, white, 0.55),
        mixColors(rgb, deepInk, 0.08),
      ]

  return {
    isDark,
    baseHex: rgbToHex(rgb.r, rgb.g, rgb.b),
    radialCenterHex,
    radialEdgeHex,
    textColor: isDark ? '#FAF8F5' : '#1C1917',
    mutedTextColor: isDark ? 'rgba(250, 248, 245, 0.78)' : 'rgba(28, 25, 23, 0.72)',
    surfaceBg: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.62)',
    surfaceBorder: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(28, 25, 23, 0.14)',
    ringColor: isDark ? 'rgba(250, 248, 245, 0.34)' : 'rgba(28, 25, 23, 0.24)',
    podiumColor: isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.72)',
    buttonBg: isDark ? '#FAF8F5' : '#1F3B2E',
    buttonText: isDark ? '#1C1917' : '#FAF8F5',
    buttonHoverBg: isDark ? '#EDE7DD' : '#162A20',
    petalColors,
  }
}
