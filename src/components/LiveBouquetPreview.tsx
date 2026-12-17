import { useMemo } from 'react'
import { Flower2 } from 'lucide-react'
import { RIBBON_OPTIONS, WRAP_OPTIONS } from '../lib/bouquetConfig'
import type {
  CustomBouquetStemSelection,
  FlowerShape,
  RibbonStyleId,
  WrapStyleId,
} from '../types'

interface LiveBouquetPreviewProps {
  stems: CustomBouquetStemSelection[]
  wrapStyle: WrapStyleId
  ribbonStyle: RibbonStyleId
  compact?: boolean
}

interface PlacedStemPhoto {
  key: string
  leftPct: number
  topPct: number
  scale: number
  rotateDeg: number
  zIndex: number
  imageUrl: string
  name: string
  isBack: boolean
}

// Organic florist fanning slots inside the wrap cone (percent coordinates on 9:10 stage)
const BOUQUET_SLOTS: Array<{
  left: number
  top: number
  scale: number
  rot: number
  z: number
  isBack: boolean
}> = [
  // Back crown & outer wings
  { left: 50, top: 27, scale: 0.92, rot: 0, z: 4, isBack: true },
  { left: 37, top: 30, scale: 0.9, rot: -18, z: 5, isBack: true },
  { left: 63, top: 30, scale: 0.9, rot: 18, z: 5, isBack: true },
  { left: 26, top: 36, scale: 0.86, rot: -32, z: 4, isBack: true },
  { left: 74, top: 36, scale: 0.86, rot: 32, z: 4, isBack: true },
  // Mid dome
  { left: 43, top: 35, scale: 0.96, rot: -9, z: 8, isBack: false },
  { left: 57, top: 35, scale: 0.96, rot: 9, z: 8, isBack: false },
  { left: 32, top: 41, scale: 0.92, rot: -24, z: 7, isBack: false },
  { left: 68, top: 41, scale: 0.92, rot: 24, z: 7, isBack: false },
  // Center hero row
  { left: 50, top: 39, scale: 1.02, rot: 2, z: 11, isBack: false },
  { left: 40, top: 45, scale: 0.96, rot: -13, z: 12, isBack: false },
  { left: 60, top: 45, scale: 0.96, rot: 13, z: 12, isBack: false },
  // Lower front cluster tucked into cone
  { left: 50, top: 48, scale: 0.98, rot: -3, z: 14, isBack: false },
  { left: 28, top: 46, scale: 0.88, rot: -28, z: 10, isBack: false },
  { left: 72, top: 46, scale: 0.88, rot: 28, z: 10, isBack: false },
  // Extra lush infill slots for larger bouquets (up to 28 rendered stems)
  { left: 44, top: 26, scale: 0.86, rot: -7, z: 3, isBack: true },
  { left: 56, top: 26, scale: 0.86, rot: 7, z: 3, isBack: true },
  { left: 21, top: 43, scale: 0.82, rot: -38, z: 6, isBack: true },
  { left: 79, top: 43, scale: 0.82, rot: 38, z: 6, isBack: true },
  { left: 46, top: 42, scale: 0.9, rot: -5, z: 13, isBack: false },
  { left: 54, top: 42, scale: 0.9, rot: 5, z: 13, isBack: false },
  { left: 35, top: 49, scale: 0.88, rot: -18, z: 15, isBack: false },
  { left: 65, top: 49, scale: 0.88, rot: 18, z: 15, isBack: false },
  { left: 42, top: 51, scale: 0.88, rot: -8, z: 16, isBack: false },
  { left: 58, top: 51, scale: 0.88, rot: 8, z: 16, isBack: false },
  { left: 31, top: 32, scale: 0.84, rot: -22, z: 4, isBack: true },
  { left: 69, top: 32, scale: 0.84, rot: 22, z: 4, isBack: true },
  { left: 50, top: 32, scale: 0.9, rot: 3, z: 6, isBack: false },
]

export function LiveBouquetPreview({
  stems,
  wrapStyle,
  ribbonStyle,
  compact = false,
}: LiveBouquetPreviewProps) {
  const wrap = WRAP_OPTIONS.find((w) => w.id === wrapStyle) ?? WRAP_OPTIONS[0]
  const ribbon = RIBBON_OPTIONS.find((r) => r.id === ribbonStyle) ?? RIBBON_OPTIONS[0]

  const totalCount = useMemo(() => stems.reduce((sum, s) => sum + s.count, 0), [stems])

  // Interleave selected stems evenly and place foliage/fillers in back crown slots
  const placedStems = useMemo<PlacedStemPhoto[]>(() => {
    const expanded: Array<{ stem: CustomBouquetStemSelection; copyIdx: number }> = []
    const isFiller = (s: FlowerShape) => s === 'eucalyptus' || s === 'lavender'
    const sorted = [...stems].sort((a, b) => Number(isFiller(b.flowerShape)) - Number(isFiller(a.flowerShape)))

    const pools = sorted.map((s) => ({ stem: s, remaining: s.count, taken: 0 }))
    let added = true
    while (added && expanded.length < BOUQUET_SLOTS.length) {
      added = false
      for (const pool of pools) {
        if (pool.remaining > 0 && expanded.length < BOUQUET_SLOTS.length) {
          expanded.push({ stem: pool.stem, copyIdx: pool.taken })
          pool.remaining -= 1
          pool.taken += 1
          added = true
        }
      }
    }

    const backSlots = BOUQUET_SLOTS.filter((s) => s.isBack)
    const frontSlots = BOUQUET_SLOTS.filter((s) => !s.isBack)
    let bIdx = 0
    let fIdx = 0

    return expanded.map(({ stem, copyIdx }) => {
      const preferBack = isFiller(stem.flowerShape)
      const slot =
        preferBack && bIdx < backSlots.length
          ? backSlots[bIdx++]
          : fIdx < frontSlots.length
          ? frontSlots[fIdx++]
          : BOUQUET_SLOTS[(bIdx + fIdx) % BOUQUET_SLOTS.length]

      return {
        key: `${stem.stemId}-${copyIdx}`,
        leftPct: slot.left,
        topPct: slot.top,
        scale: slot.scale,
        rotateDeg: slot.rot,
        zIndex: slot.z,
        imageUrl: stem.imageUrl,
        name: stem.name,
        isBack: slot.isBack,
      }
    })
  }, [stems])

  const dominantColor = useMemo(() => {
    if (stems.length === 0) return '#E8C4CC'
    return [...stems].sort((a, b) => b.count - a.count)[0].colorCode
  }, [stems])

  const extraStemsCount = Math.max(0, totalCount - BOUQUET_SLOTS.length)

  return (
    <div
      className={`relative rounded-2xl bg-[#F3EFE9] border border-[#E8E2D9] flex flex-col items-center justify-center overflow-hidden ${
        compact ? 'h-56 p-3' : 'min-h-[400px] sm:min-h-[460px] p-5'
      }`}
    >
      {/* Ambient floral halo */}
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-all duration-700 opacity-30"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${dominantColor}, transparent 68%)`,
        }}
      />

      {totalCount === 0 ? (
        <div className="relative z-10 text-center max-w-[230px] space-y-2">
          <div className="w-12 h-12 rounded-full bg-white/80 border border-[#E8E2D9] text-[#1F3B2E] flex items-center justify-center mx-auto">
            <Flower2 className="w-6 h-6" />
          </div>
          <p className="font-serif text-xl font-semibold text-[#1C1917]">Buketiniz Hazır Bekliyor</p>
          <p className="text-xs text-[#6E655E]">
            Sağdaki listeden çiçek adetlerini artırdıkça gerçek çiçek dallarıyla buketiniz burada
            canlanır.
          </p>
        </div>
      ) : (
        <div
          role="img"
          aria-label={`Özel tasarım buket önizlemesi (${totalCount} dal çiçek)`}
          className={`relative z-10 w-full aspect-[9/10] ${
            compact ? 'max-w-[180px]' : 'max-w-[340px]'
          } select-none`}
        >
          {/* Layer 1 (Back): Wrapping paper back peaks */}
          <svg
            viewBox="0 0 360 400"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
            style={{ zIndex: 1 }}
          >
            <polygon
              points="180,34 46,162 180,270 314,162"
              fill={wrap.paperColor}
              stroke={wrap.borderColor}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon
              points="106,62 34,174 180,276"
              fill={wrap.foldColor}
              stroke={wrap.borderColor}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <polygon
              points="254,62 326,174 180,276"
              fill={wrap.foldColor}
              stroke={wrap.borderColor}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>

          {/* Layer 2 (Middle): Photorealistic Transparent Stem Photos Fanned in Dome */}
          <div
            className="absolute inset-0 overflow-visible"
            style={{
              zIndex: 6,
              clipPath: 'polygon(0 0, 100% 0, 100% 62%, 59% 77%, 41% 77%, 0 62%)',
            }}
          >
            {placedStems.map((st) => (
              <div
                key={st.key}
                className="absolute w-[38%] aspect-[4/5] pointer-events-none"
                style={{
                  left: `${st.leftPct}%`,
                  top: `${st.topPct}%`,
                  zIndex: st.zIndex,
                  transformOrigin: '50% 88%',
                  transform: `translate(-50%, -50%) rotate(${st.rotateDeg}deg) scale(${st.scale})`,
                }}
              >
                <img
                  src={st.imageUrl}
                  alt=""
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain cw-stem-bloom drop-shadow-[0_10px_14px_rgba(28,25,23,0.2)]"
                  draggable={false}
                />
              </div>
            ))}
          </div>

          {/* Layer 3 (Front): Emerging Green Stems, Front Folded Wrap Cone & Satin Ribbon Bow */}
          <svg
            viewBox="0 0 360 400"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_14px_22px_rgba(28,25,23,0.16)]"
            style={{ zIndex: 20 }}
          >
            {/* Natural green stems emerging cleanly below wrap */}
            <g stroke="#4E6F3C" strokeWidth="4.4" strokeLinecap="round">
              <line x1="168" y1="296" x2="154" y2="386" />
              <line x1="174" y1="296" x2="167" y2="388" />
              <line x1="180" y1="296" x2="180" y2="390" />
              <line x1="186" y1="296" x2="193" y2="388" />
              <line x1="192" y1="296" x2="206" y2="386" />
            </g>

            {/* Front folded wrapping cone */}
            <polygon
              points="42,174 152,308 208,308 318,174 180,244"
              fill={wrap.paperColor}
              stroke={wrap.borderColor}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <polygon
              points="42,174 180,244 152,308"
              fill={wrap.foldColor}
              fillOpacity="0.65"
            />
            <polygon
              points="318,174 180,244 208,308"
              fill="#FFFFFF"
              fillOpacity="0.14"
            />

            {/* Satin ribbon collar & sculpted bow */}
            <rect
              x="146"
              y="286"
              width="68"
              height="14"
              rx="5"
              fill={ribbon.colorHex}
              stroke="rgba(0,0,0,0.16)"
              strokeWidth="0.8"
            />
            <path
              d="M180 293 C158 278, 138 286, 150 301 C160 308, 174 299, 180 293Z"
              fill={ribbon.colorHex}
              stroke="rgba(0,0,0,0.16)"
              strokeWidth="0.8"
            />
            <path
              d="M180 293 C202 278, 222 286, 210 301 C200 308, 186 299, 180 293Z"
              fill={ribbon.colorHex}
              stroke="rgba(0,0,0,0.16)"
              strokeWidth="0.8"
            />
            <path d="M175 298 L156 348 L168 341 L179 302Z" fill={ribbon.colorHex} />
            <path d="M185 298 L204 348 L192 341 L181 302Z" fill={ribbon.colorHex} />
            <circle
              cx="180"
              cy="293"
              r="6"
              fill={ribbon.colorHex}
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="0.9"
            />
          </svg>
        </div>
      )}

      {extraStemsCount > 0 && (
        <span className="relative z-20 mt-1 px-3 py-1 rounded-full bg-white/90 border border-[#E8E2D9] text-[11px] font-semibold text-[#1F3B2E] tabular-nums">
          +{extraStemsCount} ek dal bukete dahil edildi
        </span>
      )}
    </div>
  )
}
