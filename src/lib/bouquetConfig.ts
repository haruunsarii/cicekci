import type { RibbonStyleId, WrapStyleId } from '../types'

export interface WrapOption {
  id: WrapStyleId
  label: string
  subtitle: string
  price: number
  paperColor: string
  foldColor: string
  borderColor: string
}

export interface RibbonOption {
  id: RibbonStyleId
  label: string
  colorHex: string
}

export interface BouquetPreset {
  id: string
  title: string
  subtitle: string
  wrapStyle: WrapStyleId
  ribbonStyle: RibbonStyleId
  stemsBySlug: Array<{ slug: string; count: number }>
}

export const WRAP_OPTIONS: WrapOption[] = [
  {
    id: 'kraft',
    label: 'Doğal Kraft Sargı',
    subtitle: 'Sıcak mat kraft kâğıt',
    price: 0,
    paperColor: '#D4B692',
    foldColor: '#C1A17A',
    borderColor: '#A98862',
  },
  {
    id: 'blush',
    label: 'Pudra Mat Sargı',
    subtitle: 'Yumuşak pastel kâğıt',
    price: 60,
    paperColor: '#EBD3D8',
    foldColor: '#DEC0C7',
    borderColor: '#CAA4AD',
  },
  {
    id: 'linen',
    label: 'Fildişi Keten',
    subtitle: 'Doğal dokulu krem kumaş',
    price: 90,
    paperColor: '#EFE9DE',
    foldColor: '#E0D7C7',
    borderColor: '#C8BCAE',
  },
  {
    id: 'emerald',
    label: 'Zümrüt İpek',
    subtitle: 'Derin botanik yeşil sargı',
    price: 110,
    paperColor: '#2A4A3A',
    foldColor: '#1F3B2E',
    borderColor: '#162C22',
  },
]

export const RIBBON_OPTIONS: RibbonOption[] = [
  { id: 'bordo', label: 'Bordo Saten', colorHex: '#6E182A' },
  { id: 'krem', label: 'Krem İpek', colorHex: '#EAE2D3' },
  { id: 'jut', label: 'Doğal Jüt', colorHex: '#9C7E59' },
  { id: 'zumrut', label: 'Zümrüt Yeşili', colorHex: '#1F3B2E' },
  { id: 'pudra', label: 'Pudra Pembe', colorHex: '#D8A2AF' },
]

export const BOUQUET_PRESETS: BouquetPreset[] = [
  {
    id: 'romantik',
    title: 'Romantik Başlangıç',
    subtitle: '5 Kırmızı Gül + 2 Okaliptus',
    wrapStyle: 'kraft',
    ribbonStyle: 'bordo',
    stemsBySlug: [
      { slug: 'kirmizi-ekvador-gulu', count: 5 },
      { slug: 'gumus-okaliptus-cipso', count: 2 },
    ],
  },
  {
    id: 'pastel',
    title: 'Pastel Bahar',
    subtitle: '3 Pudra Şakayık + 3 Beyaz Gül + 2 Okaliptus',
    wrapStyle: 'blush',
    ribbonStyle: 'pudra',
    stemsBySlug: [
      { slug: 'pudra-pembe-sakayik', count: 3 },
      { slug: 'saf-beyaz-gul', count: 3 },
      { slug: 'gumus-okaliptus-cipso', count: 2 },
    ],
  },
  {
    id: 'gunesli',
    title: 'Güneşli Kır',
    subtitle: '3 Ayçiçeği + 4 Papatya + 2 Lavanta',
    wrapStyle: 'linen',
    ribbonStyle: 'jut',
    stemsBySlug: [
      { slug: 'gunes-aycicegi', count: 3 },
      { slug: 'kir-papatyasi', count: 4 },
      { slug: 'toros-lavanta-demeti', count: 2 },
    ],
  },
]
