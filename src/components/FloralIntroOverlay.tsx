import { useEffect, useState, type CSSProperties } from 'react'

const BURST_PETALS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2 === 0 ? 0.12 : -0.08)
  const dist = i % 2 === 0 ? 220 : 165
  const colors = ['#E8C4CC', '#D98C7F', '#9BB3A5', '#F0DFCE', '#C86452']
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
    rot: `${Math.round((angle * 180) / Math.PI + 75)}deg`,
    delay: `${(i % 4) * 45}ms`,
    size: 16 + (i % 3) * 5,
    color: colors[i % colors.length],
  }
})

export function FloralIntroOverlay() {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    if (window.location.pathname.startsWith('/yonetim')) return false
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    return true
  })

  useEffect(() => {
    if (!visible) return
    const timer = window.setTimeout(() => {
      setVisible(false)
    }, 1450)
    return () => window.clearTimeout(timer)
  }, [visible])

  if (!visible) return null

  return (
    <div
      aria-hidden="true"
      data-testid="floral-intro-overlay"
      className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center overflow-hidden"
    >
      {/* Warm alabaster veil opening radially from exact center */}
      <div className="absolute inset-0 bg-[#FAF8F5] cw-intro-veil" />

      {/* Concentric expanding botanical ring */}
      <div className="absolute w-32 h-32 rounded-full border border-[#1F3B2E]/20 cw-ring-expand" />

      {/* 14 petals bursting outward from exact center */}
      {BURST_PETALS.map((p) => (
        <svg
          key={p.id}
          viewBox="0 0 24 34"
          className="absolute cw-petal-burst"
          style={
            {
              width: p.size,
              height: p.size * 1.4,
              animationDelay: p.delay,
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
            } as CSSProperties
          }
        >
          <path
            d="M12 1C18.5 7 21 16 18.5 24C16.5 30 13.5 32.5 12 33C10.5 32.5 7.5 30 5.5 24C3 16 5.5 7 12 1Z"
            fill={p.color}
            fillOpacity="0.92"
          />
        </svg>
      ))}

      {/* Center multi-petal sculpted blossom unfurling */}
      <div className="relative flex flex-col items-center justify-center">
        <svg
          viewBox="0 0 160 160"
          className="w-28 h-28 sm:w-36 sm:h-36 cw-flower-unfurl drop-shadow-[0_12px_28px_rgba(31,59,46,0.12)]"
        >
          {/* 8 outer soft petals */}
          {Array.from({ length: 8 }, (_, idx) => (
            <g key={`outer-${idx}`} transform={`rotate(${idx * 45} 80 80)`}>
              <path
                d="M80 14C91 28 96 48 88 66C84 74 81 78 80 79C79 78 76 74 72 66C64 48 69 28 80 14Z"
                fill={idx % 2 === 0 ? '#E8C4CC' : '#F3E7DA'}
                stroke="#1F3B2E"
                strokeOpacity="0.14"
                strokeWidth="1"
              />
            </g>
          ))}
          {/* 6 inner petals */}
          {Array.from({ length: 6 }, (_, idx) => (
            <g key={`inner-${idx}`} transform={`rotate(${idx * 60 + 15} 80 80)`}>
              <path
                d="M80 34C88 45 90 59 84 71C82 75 81 78 80 79C79 78 78 75 76 71C70 59 72 45 80 34Z"
                fill={idx % 2 === 0 ? '#D98C7F' : '#9BB3A5'}
                fillOpacity="0.88"
              />
            </g>
          ))}
          {/* Center botanical core */}
          <circle cx="80" cy="80" r="10" fill="#1F3B2E" />
          <circle cx="80" cy="80" r="4" fill="#FAF8F5" />
        </svg>

        <span className="mt-3 font-serif text-xl sm:text-2xl font-semibold tracking-wide text-[#1F3B2E] cw-wordmark-fade">
          Çiçekçiw
        </span>
      </div>
    </div>
  )
}
