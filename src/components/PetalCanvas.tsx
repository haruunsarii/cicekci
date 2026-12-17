import { useEffect, useRef } from 'react'

interface PetalCanvasProps {
  colors: string[]
}

interface Petal {
  x: number
  y: number
  size: number
  vy: number
  vx: number
  swayAmp: number
  swayFreq: number
  phase: number
  rot: number
  vRot: number
  opacity: number
  color: string
  aspect: number
}

export function PetalCanvas({ colors }: PetalCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const isMobile = window.innerWidth < 768
    const petalCount = reducedMotion ? 10 : isMobile ? 18 : 28

    let width = 0
    let height = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const palette = colors.length > 0 ? colors : ['#E8C4CC', '#F5E4E8', '#D3A6B2']

    const makePetal = (randomY: boolean): Petal => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -30 - Math.random() * 80,
      size: 7 + Math.random() * 11,
      vy: 0.35 + Math.random() * 0.55,
      vx: -0.15 + Math.random() * 0.3,
      swayAmp: 0.3 + Math.random() * 0.65,
      swayFreq: 0.008 + Math.random() * 0.012,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.014,
      opacity: 0.32 + Math.random() * 0.38,
      color: palette[Math.floor(Math.random() * palette.length)],
      aspect: 0.55 + Math.random() * 0.25,
    })

    const petals: Petal[] = Array.from({ length: petalCount }, () => makePetal(true))

    const drawPetal = (p: Petal) => {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.globalAlpha = p.opacity
      ctx.fillStyle = p.color

      // Organic teardrop/rose petal curve
      const w = p.size
      const h = p.size * (1 + p.aspect)
      ctx.beginPath()
      ctx.moveTo(0, -h * 0.5)
      ctx.bezierCurveTo(w * 0.75, -h * 0.2, w * 0.65, h * 0.45, 0, h * 0.5)
      ctx.bezierCurveTo(-w * 0.65, h * 0.45, -w * 0.75, -h * 0.2, 0, -h * 0.5)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    if (reducedMotion) {
      ctx.clearRect(0, 0, width, height)
      petals.forEach(drawPetal)
      return () => window.removeEventListener('resize', resize)
    }

    let rafId = 0
    let tick = 0
    const frame = () => {
      tick += 1
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i]
        p.y += p.vy
        p.x += p.vx + Math.sin(tick * p.swayFreq + p.phase) * p.swayAmp
        p.rot += p.vRot
        if (p.y > height + 36) {
          petals[i] = makePetal(false)
        }
        drawPetal(p)
      }
      rafId = window.requestAnimationFrame(frame)
    }
    rafId = window.requestAnimationFrame(frame)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [colors])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  )
}
