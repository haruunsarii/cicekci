import React, { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2, Upload, X } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { formatTRY } from '../../lib/format'
import type { Addon } from '../../types'
import { AdminLayout } from './AdminLayout'

export function AdminAddonsPage() {
  const { refreshStorefront, showToast } = useStore()
  const [addons, setAddons] = useState<Addon[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Addon | 'new' | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('250')
  const [imageUrl, setImageUrl] = useState('/addons/chocolate.svg')
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined)
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadAddons = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{ addons: Addon[] }>('/api/admin/addons')
      setAddons(res.addons)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAddons()
  }, [loadAddons])

  const openModal = (item: Addon | 'new') => {
    setEditing(item)
    setImageDataUrl(undefined)
    if (item === 'new') {
      setName('')
      setDescription('')
      setPrice('250')
      setImageUrl('/addons/chocolate.svg')
      setIsActive(true)
    } else {
      setName(item.name)
      setDescription(item.description)
      setPrice(String(item.price))
      setImageUrl(item.image_url)
      setIsActive(Boolean(item.is_active))
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        name,
        description,
        price: Number(price),
        imageUrl,
        imageDataUrl,
        isActive,
        sortOrder: addons.length + 1,
      }
      if (editing === 'new') {
        await apiRequest('/api/admin/addons', { method: 'POST', body: JSON.stringify(payload) })
        showToast('Ek ürün eklendi.')
      } else if (editing) {
        await apiRequest(`/api/admin/addons/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        showToast('Ek ürün güncellendi.')
      }
      setEditing(null)
      await loadAddons()
      await refreshStorefront()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kaydedilemedi.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/addons/${id}`, { method: 'DELETE' })
      setAddons((prev) => prev.filter((a) => a.id !== id))
      await refreshStorefront()
      showToast('Ek ürün silindi.', 'info')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silinemedi.', 'error')
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">Ek Ürün Yönetimi</h1>
            <p className="text-xs text-[#6E655E]">
              Müşterilerin "Yanına Ekle" bölümünde seçebileceği tamamlayıcı ürünler.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal('new')}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" />
            Yeni Ek Ürün
          </button>
        </div>

        {loading ? (
          <div className="h-36 rounded-2xl bg-[#EFEAE2] animate-pulse" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {addons.map((a) => (
              <div
                key={a.id}
                className={`rounded-2xl bg-white border border-[#E8E2D9] p-4 flex flex-col justify-between gap-3 ${
                  !a.is_active ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <img
                    src={a.image_url}
                    alt={a.name}
                    className="w-14 h-14 rounded-xl bg-[#F3EFE9] object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917]">{a.name}</p>
                    <p className="text-xs text-[#1F3B2E] font-semibold tabular-nums mt-0.5">
                      {formatTRY(a.price)}
                    </p>
                    <p className="text-xs text-[#6E655E] mt-1">{a.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#EFEAE2]">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                      a.is_active ? 'bg-[#E6EFEA] text-[#1F3B2E]' : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {a.is_active ? 'Aktif' : 'Pasif'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openModal(a)}
                      className="px-3 py-1 rounded-full border border-[#E8E2D9] text-xs font-medium"
                    >
                      Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(a.id)}
                      aria-label={`${a.name} sil`}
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
      </div>

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null)
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E8E2D9] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold">
                {editing === 'new' ? 'Yeni Ek Ürün' : 'Ek Ürünü Düzenle'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} aria-label="Kapat">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="ad-name" className="block text-xs font-medium mb-1">
                  Adı
                </label>
                <input
                  id="ad-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
                />
              </div>
              <div>
                <label htmlFor="ad-price" className="block text-xs font-medium mb-1">
                  Fiyat (TL)
                </label>
                <input
                  id="ad-price"
                  type="number"
                  min={1}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ad-desc" className="block text-xs font-medium mb-1">
                  Kısa Açıklama
                </label>
                <input
                  id="ad-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const reader = new FileReader()
                      reader.onload = () => setImageDataUrl(String(reader.result))
                      reader.readAsDataURL(file)
                    }}
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#1F3B2E]"
                />
                Aktif
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full h-11 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-sm font-semibold"
              >
                {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
