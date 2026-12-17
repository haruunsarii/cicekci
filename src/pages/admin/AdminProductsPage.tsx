import React, { useCallback, useEffect, useState } from 'react'
import { Eye, EyeOff, Plus, Trash2, Upload, X } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { getContrastTheme } from '../../lib/color'
import { formatTRY } from '../../lib/format'
import type { FlowerShape, FlowerStem, ProductSizeVariant } from '../../types'
import { AdminLayout } from './AdminLayout'

interface AdminCategory {
  id: number
  name: string
  slug: string
  sort_order: number
  is_active: boolean
}

interface AdminProduct {
  id: number
  name: string
  slug: string
  description: string
  price: number
  image_url: string
  color_code: string
  is_active: boolean
  sort_order: number
  categoryIds: number[]
  sizeVariants?: ProductSizeVariant[]
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Dosya okunamadı'))
    reader.readAsDataURL(file)
  })
}

export function AdminProductsPage() {
  const { refreshStorefront, showToast } = useStore()
  const [activeTab, setActiveTab] = useState<'products' | 'stems'>('products')
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [stems, setStems] = useState<FlowerStem[]>([])
  const [loading, setLoading] = useState(true)

  const [editingStem, setEditingStem] = useState<FlowerStem | 'new' | null>(null)
  const [stemName, setStemName] = useState('')
  const [stemCat, setStemCat] = useState<'Ana Çiçek' | 'Tamamlayıcı' | 'Yeşillik'>('Ana Çiçek')
  const [stemDesc, setStemDesc] = useState('')
  const [stemPrice, setStemPrice] = useState('120')
  const [stemColor, setStemColor] = useState('#8B1E2E')
  const [stemShape, setStemShape] = useState<FlowerShape>('rose')
  const [stemImageUrl, setStemImageUrl] = useState('/products/bouquet-1.webp')
  const [stemImageDataUrl, setStemImageDataUrl] = useState<string | undefined>(undefined)
  const [stemActive, setStemActive] = useState(true)
  const [stemSaving, setStemSaving] = useState(false)

  const [newCategoryName, setNewCategoryName] = useState('')
  const [catSaving, setCatSaving] = useState(false)

  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [colorCode, setColorCode] = useState('#5B1220')
  const [imageUrl, setImageUrl] = useState('')
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined)
  const [isActive, setIsActive] = useState(true)
  const [sortOrder, setSortOrder] = useState('0')
  const [categoryIds, setCategoryIds] = useState<number[]>([])
  const [sizeVariants, setSizeVariants] = useState<ProductSizeVariant[]>([
    { label: 'Standart', stemsNote: 'Klasik dolgunluk', priceDelta: 0 },
    { label: 'Büyük', stemsNote: '+%40 daha fazla çiçek', priceDelta: 450 },
    { label: 'Deluxe', stemsNote: 'Gösterişli özel aranjman', priceDelta: 950 },
  ])
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [prodRes, stemRes] = await Promise.all([
        apiRequest<{ products: AdminProduct[]; categories: AdminCategory[] }>('/api/admin/products'),
        apiRequest<{ stems: FlowerStem[] }>('/api/admin/stems'),
      ])
      setProducts(prodRes.products)
      setCategories(prodRes.categories)
      setStems(stemRes.stems)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ürünler yüklenemedi.', 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const openModal = (item: AdminProduct | 'new') => {
    setEditing(item)
    setImageDataUrl(undefined)
    if (item === 'new') {
      setName('')
      setDescription('')
      setPrice('1500')
      setColorCode('#E8C4CC')
      setImageUrl('/products/bouquet-1.webp')
      setIsActive(true)
      setSortOrder(String(products.length + 1))
      setCategoryIds([])
      setSizeVariants([
        { label: 'Standart', stemsNote: 'Klasik dolgunluk', priceDelta: 0 },
        { label: 'Büyük', stemsNote: '+%40 daha fazla çiçek', priceDelta: 450 },
        { label: 'Deluxe', stemsNote: 'Gösterişli özel aranjman', priceDelta: 950 },
      ])
    } else {
      setName(item.name)
      setDescription(item.description)
      setPrice(String(item.price))
      setColorCode(item.color_code)
      setImageUrl(item.image_url)
      setIsActive(item.is_active)
      setSortOrder(String(item.sort_order))
      setCategoryIds(item.categoryIds)
      setSizeVariants(
        item.sizeVariants && item.sizeVariants.length > 0
          ? item.sizeVariants
          : [
              { label: 'Standart', stemsNote: 'Klasik dolgunluk', priceDelta: 0 },
              { label: 'Büyük', stemsNote: '+%40 daha fazla çiçek', priceDelta: 450 },
              { label: 'Deluxe', stemsNote: 'Gösterişli özel aranjman', priceDelta: 950 },
            ]
      )
    }
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        name,
        description,
        price: Number(price),
        imageUrl,
        imageDataUrl,
        colorCode,
        isActive,
        sortOrder: Number(sortOrder) || 0,
        categoryIds,
        sizeVariants: sizeVariants.filter((v) => v.label.trim().length > 0),
      }
      if (editing === 'new') {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        showToast('Yeni buket eklendi.')
      } else if (editing) {
        await apiRequest(`/api/admin/products/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        showToast('Buket güncellendi.')
      }
      setEditing(null)
      await loadData()
      await refreshStorefront()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kaydedilemedi.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleProduct = async (id: number) => {
    try {
      const res = await apiRequest<{ isActive: boolean }>(`/api/admin/products/${id}/toggle`, {
        method: 'PATCH',
      })
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, is_active: res.isActive } : p)))
      await refreshStorefront()
      showToast(res.isActive ? 'Ürün satışa açıldı.' : 'Ürün geçici olarak satıştan kaldırıldı.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Durum değiştirilemedi.', 'error')
    }
  }

  const handleDeleteProduct = async (id: number) => {
    try {
      await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' })
      setProducts((prev) => prev.filter((p) => p.id !== id))
      await refreshStorefront()
      showToast('Ürün kalıcı olarak silindi.', 'info')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCategoryName.trim()) return
    setCatSaving(true)
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCategoryName.trim(), sortOrder: categories.length + 1 }),
      })
      setNewCategoryName('')
      await loadData()
      await refreshStorefront()
      showToast('Kategori eklendi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kategori eklenemedi.', 'error')
    } finally {
      setCatSaving(false)
    }
  }

  const handleDeleteCategory = async (id: number) => {
    try {
      await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE' })
      await loadData()
      await refreshStorefront()
      showToast('Kategori kaldırıldı.', 'info')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  const openStemModal = (item: FlowerStem | 'new') => {
    setEditingStem(item)
    setStemImageDataUrl(undefined)
    if (item === 'new') {
      setStemName('')
      setStemCat('Ana Çiçek')
      setStemDesc('')
      setStemPrice('130')
      setStemColor('#8B1E2E')
      setStemShape('rose')
      setStemImageUrl('/products/bouquet-1.webp')
      setStemActive(true)
    } else {
      setStemName(item.name)
      setStemCat(item.category)
      setStemDesc(item.description)
      setStemPrice(String(item.unit_price))
      setStemColor(item.color_code)
      setStemShape(item.flower_shape)
      setStemImageUrl(item.image_url)
      setStemActive(Boolean(item.is_active))
    }
  }

  const handleSaveStem = async (e: React.FormEvent) => {
    e.preventDefault()
    setStemSaving(true)
    try {
      const payload = {
        name: stemName,
        category: stemCat,
        description: stemDesc,
        unitPrice: Number(stemPrice),
        colorCode: stemColor,
        flowerShape: stemShape,
        imageUrl: stemImageUrl,
        imageDataUrl: stemImageDataUrl,
        isActive: stemActive,
        sortOrder: stems.length + 1,
      }
      if (editingStem === 'new') {
        await apiRequest('/api/admin/stems', { method: 'POST', body: JSON.stringify(payload) })
        showToast('Yeni çiçek türü eklendi.')
      } else if (editingStem) {
        await apiRequest(`/api/admin/stems/${editingStem.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        showToast('Çiçek türü güncellendi.')
      }
      setEditingStem(null)
      await loadData()
      await refreshStorefront()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kaydedilemedi.', 'error')
    } finally {
      setStemSaving(false)
    }
  }

  const handleToggleStem = async (id: number) => {
    try {
      const res = await apiRequest<{ isActive: boolean }>(`/api/admin/stems/${id}/toggle`, {
        method: 'PATCH',
      })
      setStems((prev) => prev.map((s) => (s.id === id ? { ...s, is_active: res.isActive } : s)))
      await refreshStorefront()
      showToast(res.isActive ? 'Çiçek türü aktifleştirildi.' : 'Çiçek türü pasifleştirildi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Durum değiştirilemedi.', 'error')
    }
  }

  const handleDeleteStem = async (id: number) => {
    try {
      await apiRequest(`/api/admin/stems/${id}`, { method: 'DELETE' })
      setStems((prev) => prev.filter((s) => s.id !== id))
      await refreshStorefront()
      showToast('Çiçek türü silindi.', 'info')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  const previewTheme = getContrastTheme(colorCode)

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`h-10 px-4 rounded-full text-xs font-semibold border transition-colors ${
              activeTab === 'products'
                ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                : 'bg-white text-[#1C1917] border-[#E8E2D9]'
            }`}
          >
            Hazır Buketler ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stems')}
            className={`h-10 px-4 rounded-full text-xs font-semibold border transition-colors ${
              activeTab === 'stems'
                ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                : 'bg-white text-[#1C1917] border-[#E8E2D9]'
            }`}
          >
            Tekli Çiçekler / Buket Tasarımı ({stems.length})
          </button>
        </div>

        {activeTab === 'stems' ? (
          <section className="space-y-4 cw-panel-reveal">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
                  Tekli Çiçek Türleri
                </h1>
                <p className="text-xs text-[#6E655E]">
                  Müşterilerin "Kendi Buketini Tasarla" sayfasında adet seçtiği çiçek dalları.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openStemModal('new')}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold shrink-0"
              >
                <Plus className="w-4 h-4" />
                Yeni Çiçek Türü
              </button>
            </div>

            {loading ? (
              <div className="h-44 rounded-2xl bg-[#EFEAE2] animate-pulse" />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {stems.map((st) => (
                  <div
                    key={st.id}
                    className={`rounded-2xl bg-white border border-[#E8E2D9] p-4 flex flex-col justify-between gap-3 ${
                      !st.is_active ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-16 h-16 rounded-xl p-1.5 flex items-center justify-center shrink-0 bg-[#F3EFE9] relative overflow-hidden"
                      >
                        <div
                          className="absolute inset-0 opacity-25"
                          style={{ backgroundColor: st.color_code }}
                        />
                        <img
                          src={st.image_url}
                          alt={st.name}
                          className="relative z-10 w-full h-full object-contain"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-[11px] font-medium text-[#6E655E]">{st.category}</span>
                        <h3 className="font-serif text-lg font-semibold text-[#1C1917] leading-snug">
                          {st.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#1F3B2E] tabular-nums mt-0.5">
                          {formatTRY(st.unit_price)} / dal
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-[#EFEAE2]">
                      <button
                        type="button"
                        onClick={() => void handleToggleStem(st.id)}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border ${
                          st.is_active
                            ? 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]'
                            : 'bg-stone-100 text-stone-700 border-stone-300'
                        }`}
                      >
                        {st.is_active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {st.is_active ? 'Aktif' : 'Pasif'}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openStemModal(st)}
                          className="px-3 py-1 rounded-full border border-[#E8E2D9] text-xs font-medium hover:bg-[#F3EFE9]"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStem(st.id)}
                          aria-label={`${st.name} sil`}
                          className="p-1.5 text-[#6E655E] hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-8 cw-panel-reveal">
        {/* Categories Management */}
        <section className="rounded-2xl bg-white border border-[#E8E2D9] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Kategoriler</h2>
              <p className="text-xs text-[#6E655E]">Mağaza vitrininde görünen kategori sekmeleri.</p>
            </div>
            <form onSubmit={handleAddCategory} className="flex items-center gap-2">
              <input
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Yeni kategori adı"
                aria-label="Yeni kategori adı"
                className="h-10 px-3.5 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
              />
              <button
                type="submit"
                disabled={catSaving}
                className="h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold shrink-0"
              >
                Ekle
              </button>
            </form>
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="inline-flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-full bg-[#F3EFE9] border border-[#E8E2D9] text-xs font-medium"
              >
                <span>{cat.name}</span>
                <button
                  type="button"
                  onClick={() => void handleDeleteCategory(cat.id)}
                  aria-label={`${cat.name} kategorisini sil`}
                  className="w-5 h-5 rounded-full hover:bg-red-100 text-[#6E655E] hover:text-red-700 flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Products List */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">Buketler & Ürünler</h1>
              <p className="text-xs text-[#6E655E]">
                Renk kodlarını ürün sayfası arka planı için renk seçiciyle ayarlayabilirsiniz.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openModal('new')}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold shrink-0"
            >
              <Plus className="w-4 h-4" />
              Yeni Ürün
            </button>
          </div>

          {loading ? (
            <div className="h-44 rounded-2xl bg-[#EFEAE2] animate-pulse" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className={`rounded-2xl bg-white border border-[#E8E2D9] p-4 flex flex-col justify-between gap-3 ${
                    !prod.is_active ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex gap-3.5 items-start">
                    <div
                      className="w-20 h-24 rounded-xl p-2 flex items-center justify-center shrink-0"
                      style={{ backgroundColor: prod.color_code }}
                    >
                      <img src={prod.image_url} alt={prod.name} className="w-full h-full object-contain" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: prod.color_code }}
                          title={prod.color_code}
                        />
                        <span className="font-mono text-[11px] text-[#6E655E]">{prod.color_code}</span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-[#1C1917] leading-snug mt-1">
                        {prod.name}
                      </h3>
                      <p className="text-sm font-semibold text-[#1F3B2E] tabular-nums mt-0.5">
                        {formatTRY(prod.price)}
                      </p>
                      <p className="text-[11px] text-[#6E655E] mt-1 line-clamp-2">{prod.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EFEAE2]">
                    <button
                      type="button"
                      onClick={() => void handleToggleProduct(prod.id)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border ${
                        prod.is_active
                          ? 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]'
                          : 'bg-stone-100 text-stone-700 border-stone-300'
                      }`}
                    >
                      {prod.is_active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {prod.is_active ? 'Aktif' : 'Pasif'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openModal(prod)}
                        className="px-3 py-1.5 rounded-full border border-[#E8E2D9] text-xs font-medium hover:bg-[#F3EFE9]"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(prod.id)}
                        aria-label={`${prod.name} ürününü sil`}
                        className="p-1.5 rounded-full text-[#6E655E] hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
        )}
      </div>

      {/* Product Editor Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null)
          }}
        >
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white border border-[#E8E2D9] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                {editing === 'new' ? 'Yeni Buket Ekle' : 'Buketi Düzenle'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Kapat"
                className="w-9 h-9 rounded-full hover:bg-[#F3EFE9] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-name" className="block text-xs font-medium mb-1">
                    Ürün Adı
                  </label>
                  <input
                    id="prod-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prod-price" className="block text-xs font-medium mb-1">
                    Fiyat (TL)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min={1}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-medium mb-1">
                  Açıklama
                </label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>

              {/* Color Picker + Live Contrast Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label htmlFor="prod-color" className="block text-xs font-medium mb-1">
                    Ürün Sahne Renk Kodu
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="prod-color"
                      type="color"
                      value={colorCode}
                      onChange={(e) => setColorCode(e.target.value.toUpperCase())}
                      className="w-12 h-11 rounded-xl border border-[#E8E2D9] cursor-pointer p-1 bg-white"
                    />
                    <input
                      type="text"
                      value={colorCode}
                      onChange={(e) => setColorCode(e.target.value)}
                      pattern="^#[0-9A-Fa-f]{6}$"
                      aria-label="Hex renk kodu"
                      className="flex-1 h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm font-mono uppercase"
                    />
                  </div>
                </div>

                <div
                  className="rounded-xl p-3 border border-[#E8E2D9] flex items-center gap-3"
                  style={{
                    backgroundColor: previewTheme.baseHex,
                    color: previewTheme.textColor,
                  }}
                >
                  <img
                    src={imageDataUrl || imageUrl}
                    alt="Önizleme"
                    className="w-12 h-14 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-serif text-base font-semibold truncate">{name || 'Buket Önizleme'}</p>
                    <p className="text-[11px] opacity-80">
                      Yazı kontrastı: {previewTheme.isDark ? 'Açık yazı' : 'Koyu yazı'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Image Upload */}
              <div>
                <label className="block text-xs font-medium mb-1">Şeffaf Buket Görseli</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-xs font-medium cursor-pointer hover:border-[#1F3B2E]">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Dosyadan Yükle (PNG/WebP)</span>
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          const dataUrl = await readFileAsDataUrl(file)
                          setImageDataUrl(dataUrl)
                        }
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value)
                      setImageDataUrl(undefined)
                    }}
                    placeholder="/products/bouquet-1.webp"
                    aria-label="Görsel URL"
                    className="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                  />
                </div>
              </div>

              {/* Categories checkboxes */}
              <div>
                <p className="text-xs font-medium mb-2">Kategoriler</p>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const checked = categoryIds.includes(cat.id)
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setCategoryIds((prev) =>
                            checked ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                          )
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                          checked
                            ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                            : 'bg-[#FAF8F5] text-[#1C1917] border-[#E8E2D9]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Buket Boyut Seçenekleri */}
              <div className="space-y-2 pt-2 border-t border-[#EFEAE2]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#1C1917]">
                    Boyut Seçenekleri ve Fiyat Farkı (TL)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSizeVariants((prev) => [
                        ...prev,
                        { label: '', stemsNote: '', priceDelta: 0 },
                      ])
                    }
                    className="text-xs font-semibold text-[#1F3B2E] hover:underline"
                  >
                    + Boyut Ekle
                  </button>
                </div>
                <div className="space-y-2">
                  {sizeVariants.map((variant, idx) => (
                    <div key={idx} className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <input
                        type="text"
                        value={variant.label}
                        onChange={(e) =>
                          setSizeVariants((prev) =>
                            prev.map((v, i) => (i === idx ? { ...v, label: e.target.value } : v))
                          )
                        }
                        placeholder="Örn: Standart"
                        className="w-28 h-9 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                      />
                      <input
                        type="text"
                        value={variant.stemsNote}
                        onChange={(e) =>
                          setSizeVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, stemsNote: e.target.value } : v
                            )
                          )
                        }
                        placeholder="Dolgunluk notu"
                        className="flex-1 min-w-[120px] h-9 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={variant.priceDelta}
                        onChange={(e) =>
                          setSizeVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, priceDelta: Number(e.target.value || 0) } : v
                            )
                          )
                        }
                        placeholder="+ TL"
                        className="w-24 h-9 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs tabular-nums"
                      />
                      {sizeVariants.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSizeVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Boyutu kaldır"
                          className="p-1.5 text-red-700 hover:bg-red-50 rounded-full"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#EFEAE2]">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#1F3B2E]"
                  />
                  Satışta (Aktif)
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 px-6 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingStem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingStem(null)
          }}
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white border border-[#E8E2D9] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                {editingStem === 'new' ? 'Yeni Çiçek Türü Ekle' : 'Çiçek Türünü Düzenle'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingStem(null)}
                aria-label="Kapat"
                className="w-9 h-9 rounded-full hover:bg-[#F3EFE9] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStem} className="space-y-4">
              <div>
                <label htmlFor="st-name" className="block text-xs font-medium mb-1">
                  Çiçek Adı
                </label>
                <input
                  id="st-name"
                  required
                  value={stemName}
                  onChange={(e) => setStemName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="st-cat" className="block text-xs font-medium mb-1">
                    Grup
                  </label>
                  <select
                    id="st-cat"
                    value={stemCat}
                    onChange={(e) =>
                      setStemCat(e.target.value as 'Ana Çiçek' | 'Tamamlayıcı' | 'Yeşillik')
                    }
                    className="w-full h-11 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  >
                    <option value="Ana Çiçek">Ana Çiçek</option>
                    <option value="Tamamlayıcı">Tamamlayıcı</option>
                    <option value="Yeşillik">Yeşillik</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="st-price" className="block text-xs font-medium mb-1">
                    Dal Fiyatı (TL)
                  </label>
                  <input
                    id="st-price"
                    type="number"
                    min={1}
                    required
                    value={stemPrice}
                    onChange={(e) => setStemPrice(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="st-shape" className="block text-xs font-medium mb-1">
                    Canlı Önizleme Formu
                  </label>
                  <select
                    id="st-shape"
                    value={stemShape}
                    onChange={(e) => setStemShape(e.target.value as FlowerShape)}
                    className="w-full h-11 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                  >
                    <option value="rose">Gül</option>
                    <option value="peony">Şakayık</option>
                    <option value="sunflower">Ayçiçeği</option>
                    <option value="lily">Lilyum</option>
                    <option value="tulip">Lale</option>
                    <option value="daisy">Papatya</option>
                    <option value="lavender">Lavanta</option>
                    <option value="eucalyptus">Okaliptus / Yeşillik</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="st-color" className="block text-xs font-medium mb-1">
                    Çiçek Rengi
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="st-color"
                      type="color"
                      value={stemColor}
                      onChange={(e) => setStemColor(e.target.value.toUpperCase())}
                      className="w-12 h-11 rounded-xl border border-[#E8E2D9] p-1 bg-white cursor-pointer"
                    />
                    <input
                      type="text"
                      value={stemColor}
                      onChange={(e) => setStemColor(e.target.value)}
                      className="flex-1 h-11 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-xs font-mono uppercase"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="st-desc" className="block text-xs font-medium mb-1">
                  Kısa Açıklama
                </label>
                <input
                  id="st-desc"
                  value={stemDesc}
                  onChange={(e) => setStemDesc(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-[#E8E2D9] bg-[#FAF8F5] text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Görsel Yükle</span>
                  <input
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (file) setStemImageDataUrl(await readFileAsDataUrl(file))
                    }}
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#EFEAE2]">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stemActive}
                    onChange={(e) => setStemActive(e.target.checked)}
                    className="w-4 h-4 accent-[#1F3B2E]"
                  />
                  Aktif
                </label>
                <button
                  type="submit"
                  disabled={stemSaving}
                  className="h-11 px-6 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
                >
                  {stemSaving ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
