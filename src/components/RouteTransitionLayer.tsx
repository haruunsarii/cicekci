import React, { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLocation } from 'react-router-dom'
import { useStore } from '../context/StoreContext'

type TransitionKind =
  | 'home-sweep'
  | 'builder-unfold'
  | 'product-bloom'
  | 'checkout-curtain'
  | 'success-fountain'
  | 'account-slide'
  | 'admin-clean'

function classifyRoute(pathname: string): TransitionKind {
  if (pathname === '/') return 'home-sweep'
  if (pathname === '/buket-tasarla') return 'builder-unfold'
  if (pathname.startsWith('/urun/')) return 'product-bloom'
  if (pathname === '/siparis') return 'checkout-curtain'
  if (pathname.startsWith('/siparis-onay/')) return 'success-fountain'
  if (pathname.startsWith('/hesabim') || pathname === '/giris' || pathname === '/kayit') {
    return 'account-slide'
  }
  return 'admin-clean'
}

const SWEEP_PETALS = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  top: `${12 + i * 8}%`,
  delay: `${i * 38}ms`,
  size: 14 + (i % 3) * 5,
  color: ['#E8C4CC', '#9BB3A5', '#D98C7F', '#F0DFCE'][i % 4],
}))

const FOUNTAIN_PETALS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${8 + i * 6.5}%`,
  fx: `${(i % 2 === 0 ? 1 : -1) * (25 + (i % 4) * 18)}px`,
  fy: `-${62 + (i % 4) * 12}vh`,
  frot: `${(i % 2 === 0 ? 1 : -1) * (160 + i * 22)}deg`,
  delay: `${(i % 5) * 45}ms`,
  size: 15 + (i % 3) * 4,
  color: ['#E8C4CC', '#D98C7F', '#C86452', '#9BB3A5', '#F0DFCE'][i % 5],
}))

const BUILDER_PETALS = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  left: `${8 + i * 9}%`,
  bx: `${(i % 2 === 0 ? 1 : -1) * (20 + (i % 3) * 16)}px`,
  brot: `${(i % 2 === 0 ? 1 : -1) * (150 + i * 20)}deg`,
  delay: `${(i % 4) * 40}ms`,
  size: 14 + (i % 3) * 4,
  color: ['#E8C4CC', '#9BB3A5', '#D98C7F', '#F0DFCE'][i % 4],
}))

export function RouteTransitionLayer({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const { storefront } = useStore()
  const prevPathnameRef = useRef<string>(location.pathname)

  const [transitionKey, setTransitionKey] = useState(0)
  const [activeEffect, setActiveEffect] = useState<{
    kind: TransitionKind
    colorCode: string
    key: number
  } | null>(null)
  const [contentClass, setContentClass] = useState('')

  useEffect(() => {
    const prevPath = prevPathnameRef.current
    const nextPath = location.pathname

    if (prevPath === nextPath) return
    prevPathnameRef.current = nextPath

    // Scroll to top smoothly on route changes (preserving instant reset)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    const kind = classifyRoute(nextPath)
    const nextKey = transitionKey + 1
    setTransitionKey(nextKey)

    let productColor = '#E8C4CC'
    if (kind === 'product-bloom' && storefront?.products) {
      const slug = nextPath.replace('/urun/', '').split('/')[0]
      const found = storefront.products.find((p) => p.slug === slug)
      if (found?.color_code) productColor = found.color_code
    }

    // Never wrap ProductPage in a transform animation so FLIP rect measurement stays exact
    if (kind === 'home-sweep' || kind === 'checkout-curtain' || kind === 'builder-unfold') {
      setContentClass('cw-page-rise')
    } else if (kind === 'account-slide') {
      setContentClass('cw-page-slide')
    } else if (kind === 'success-fountain') {
      setContentClass('cw-page-pop')
    } else {
      setContentClass('')
    }

    setActiveEffect({ kind, colorCode: productColor, key: nextKey })

    const duration =
      kind === 'admin-clean'
        ? 420
        : kind === 'account-slide'
        ? 600
        : kind === 'success-fountain'
        ? 950
        : 880

    const timer = window.setTimeout(() => {
      setActiveEffect((curr) => (curr?.key === nextKey ? null : curr))
    }, duration)

    const classTimer = window.setTimeout(() => {
      setContentClass('')
    }, 520)

    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(classTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  return (
    <>
      <div
        className={contentClass || undefined}
      >
        {children}
      </div>

      {activeEffect && (
        <div
          key={`fx-${activeEffect.key}`}
          aria-hidden="true"
          data-transition-kind={activeEffect.kind}
          className="fixed inset-0 z-[85] pointer-events-none overflow-hidden"
        >
          {/* 1. Product Detail: Center Color-Bloom Ripple */}
          {activeEffect.kind === 'product-bloom' && (
            <>
              <div
                className="absolute left-1/2 top-1/2 w-[55vmax] h-[55vmax] rounded-full cw-product-ripple"
                style={{
                  background: `radial-gradient(circle, ${activeEffect.colorCode}CC 0%, ${activeEffect.colorCode}66 55%, transparent 80%)`,
                }}
              />
              <div
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border cw-ring-expand"
                style={{ borderColor: activeEffect.colorCode }}
              />
            </>
          )}

          {/* 2. Home Return: Diagonal Botanical Petal Breeze */}
          {activeEffect.kind === 'home-sweep' &&
            SWEEP_PETALS.map((p) => (
              <svg
                key={p.id}
                viewBox="0 0 24 34"
                className="absolute left-0 cw-sweep-petal"
                style={{
                  top: p.top,
                  width: p.size,
                  height: p.size * 1.4,
                  animationDelay: p.delay,
                }}
              >
                <path
                  d="M12 1C18.5 7 21 16 18.5 24C16.5 30 13.5 32.5 12 33C10.5 32.5 7.5 30 5.5 24C3 16 5.5 7 12 1Z"
                  fill={p.color}
                  fillOpacity="0.88"
                />
              </svg>
            ))}

          {/* 2b. Custom Bouquet Builder: Cascading Atelier Petals */}
          {activeEffect.kind === 'builder-unfold' &&
            BUILDER_PETALS.map((p) => (
              <svg
                key={p.id}
                viewBox="0 0 24 34"
                className="absolute top-0 cw-builder-petal"
                style={
                  {
                    left: p.left,
                    width: p.size,
                    height: p.size * 1.4,
                    animationDelay: p.delay,
                    '--bx': p.bx,
                    '--brot': p.brot,
                  } as CSSProperties
                }
              >
                <path
                  d="M12 1C18.5 7 21 16 18.5 24C16.5 30 13.5 32.5 12 33C10.5 32.5 7.5 30 5.5 24C3 16 5.5 7 12 1Z"
                  fill={p.color}
                  fillOpacity="0.9"
                />
              </svg>
            ))}

          {/* 3. Checkout: Silk Linen Curtains Parting from Center */}
          {activeEffect.kind === 'checkout-curtain' && (
            <>
              <div className="absolute inset-y-0 left-0 w-1/2 bg-[#F3EFE9] border-r border-[#1F3B2E]/15 cw-curtain-left" />
              <div className="absolute inset-y-0 right-0 w-1/2 bg-[#F3EFE9] border-l border-[#1F3B2E]/15 cw-curtain-right" />
              <div className="absolute left-1/2 top-1/2 cw-seal-fade flex items-center justify-center w-16 h-16 rounded-full bg-[#FAF8F5] border border-[#1F3B2E]/25 shadow-md">
                <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
                  <path
                    d="M20 9C22 12.8 24.5 16 24.5 20C24.5 24 22 27.2 20 31C18 27.2 15.5 24 15.5 20C15.5 16 18 12.8 20 9Z"
                    stroke="#1F3B2E"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M9 20C12.8 18 16 15.5 20 15.5C24 15.5 27.2 18 31 20C27.2 22 24 24.5 20 24.5C16 24.5 12.8 22 9 20Z"
                    stroke="#1F3B2E"
                    strokeWidth="1.5"
                  />
                  <circle cx="20" cy="20" r="2.2" fill="#1F3B2E" />
                </svg>
              </div>
            </>
          )}

          {/* 4. Order Success: Celebratory Petal Fountain */}
          {activeEffect.kind === 'success-fountain' &&
            FOUNTAIN_PETALS.map((p) => (
              <svg
                key={p.id}
                viewBox="0 0 24 34"
                className="absolute bottom-0 cw-fountain-petal"
                style={
                  {
                    left: p.left,
                    width: p.size,
                    height: p.size * 1.4,
                    animationDelay: p.delay,
                    '--fx': p.fx,
                    '--fy': p.fy,
                    '--frot': p.frot,
                  } as CSSProperties
                }
              >
                <path
                  d="M12 1C18.5 7 21 16 18.5 24C16.5 30 13.5 32.5 12 33C10.5 32.5 7.5 30 5.5 24C3 16 5.5 7 12 1Z"
                  fill={p.color}
                  fillOpacity="0.9"
                />
              </svg>
            ))}

          {/* 5. Account / Auth: Botanical Top Accent Glide */}
          {activeEffect.kind === 'account-slide' && (
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#9BB3A5] via-[#1F3B2E] to-[#E8C4CC] cw-leaf-bar" />
          )}

          {/* 6. Admin: Clean Minimal Hairline */}
          {activeEffect.kind === 'admin-clean' && (
            <div className="absolute top-0 inset-x-0 h-0.5 bg-[#1F3B2E] cw-leaf-bar" />
          )}
        </div>
      )}
    </>
  )
}
