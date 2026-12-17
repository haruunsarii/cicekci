import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { apiRequest } from '../../lib/api'
import { formatTRY } from '../../lib/format'
import type { DeliveryZone } from '../../types'
import { AdminLayout } from './AdminLayout'

export function AdminZonesPage() {
  const { refreshStorefront, showToast } = useStore()
  const [zones, setZones] = useState<DeliveryZone[]>([])
  const [loading, setLoading] = useState(true)
  const [districtFilter, setDistrictFilter] = useState('Tümü')
  const [search, setSearch] = useState('')

  const [newDistrict, setNewDistrict] = useState('Muratpaşa')
  const [newNeighborhood, setNewNeighborhood] = useState('')
  const [newFee, setNewFee] = useState('0')
  const [adding, setAdding] = useState(false)

  const loadZones = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{ zones: DeliveryZone[] }>('/api/admin/zones')
      setZones(res.zones)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadZones()
  }, [loadZones])

  const districts = useMemo(() => {
    const s = new Set<string>()
    for (const z of zones) s.add(z.district)
    return ['Tümü', ...s]
  }, [zones])

  const filtered = useMemo(() => {
    return zones.filter((z) => {
      if (districtFilter !== 'Tümü' && z.district !== districtFilter) return false
      if (
        search.trim() &&
        !`${z.district} ${z.neighborhood}`.toLowerCase().includes(search.trim().toLowerCase())
      ) {
        return false
      }
      return true
    })
  }, [zones, districtFilter, search])

  const handleToggle = async (zone: DeliveryZone) => {
    try {
      const nextActive = !zone.is_active
      await apiRequest(`/api/admin/zones/${zone.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive }),
      })
      setZones((prev) => prev.map((z) => (z.id === zone.id ? { ...z, is_active: nextActive } : z)))
      await refreshStorefront()
      showToast(`${zone.neighborhood} ${nextActive ? 'aktif' : 'pasif'} hale getirildi.`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Güncellenemedi.', 'error')
    }
  }

  const handleFeeChange = async (zone: DeliveryZone, fee: number) => {
    try {
      await apiRequest(`/api/admin/zones/${zone.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ deliveryFee: Math.max(0, fee) }),
      })
      setZones((prev) =>
        prev.map((z) => (z.id === zone.id ? { ...z, delivery_fee: Math.max(0, fee) } : z))
      )
      await refreshStorefront()
      showToast(`${zone.neighborhood} teslimat ücreti güncellendi.`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ücret güncellenemedi.', 'error')
    }
  }

  const handleAddZone = async (e: React.FormEvent) => {
    e.preventDefault()
    setAdding(true)
    try {
      await apiRequest('/api/admin/zones', {
        method: 'POST',
        body: JSON.stringify({
          district: newDistrict,
          neighborhood: newNeighborhood,
          deliveryFee: Number(newFee) || 0,
          isActive: true,
        }),
      })
      setNewNeighborhood('')
      setNewFee('0')
      await loadZones()
      await refreshStorefront()
      showToast('Yeni mahalle eklendi.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Eklenemedi.', 'error')
    } finally {
      setAdding(false)
    }
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">
            Antalya Teslimat Bölgeleri
          </h1>
          <p className="text-xs text-[#6E655E] mt-0.5">
            Her mahalleyi tek tıkla aktif/pasif yapabilir ve mahalleye özel teslimat ücreti
            tanımlayabilirsiniz. Pasif mahallelere sipariş verilemez.
          </p>
        </div>

        {/* Add Neighborhood Form */}
        <form
          onSubmit={handleAddZone}
          className="rounded-2xl bg-white border border-[#E8E2D9] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label htmlFor="zn-dist" className="block text-xs font-medium mb-1">
              İlçe
            </label>
            <input
              id="zn-dist"
              required
              value={newDistrict}
              onChange={(e) => setNewDistrict(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
          <div>
            <label htmlFor="zn-neigh" className="block text-xs font-medium mb-1">
              Mahalle Adı
            </label>
            <input
              id="zn-neigh"
              required
              value={newNeighborhood}
              onChange={(e) => setNewNeighborhood(e.target.value)}
              placeholder="Örn: Konuksever"
              className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm"
            />
          </div>
          <div>
            <label htmlFor="zn-fee" className="block text-xs font-medium mb-1">
              Ek Teslimat Ücreti (TL)
            </label>
            <input
              id="zn-fee"
              type="number"
              min={0}
              value={newFee}
              onChange={(e) => setNewFee(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="h-10 px-4 rounded-full bg-[#1F3B2E] text-[#FAF8F5] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Mahalle Ekle
          </button>
        </form>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6E655E] absolute left-3.5 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mahalle veya ilçe ara..."
              className="w-full h-10 pl-10 pr-3 rounded-full bg-white border border-[#E8E2D9] text-sm"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {districts.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDistrictFilter(d)}
                className={`shrink-0 h-10 px-3.5 rounded-full text-xs font-medium border ${
                  districtFilter === d
                    ? 'bg-[#1F3B2E] text-[#FAF8F5] border-[#1F3B2E]'
                    : 'bg-white text-[#1C1917] border-[#E8E2D9]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* Zones List */}
        {loading ? (
          <div className="h-44 rounded-2xl bg-[#EFEAE2] animate-pulse" />
        ) : (
          <div className="rounded-2xl bg-white border border-[#E8E2D9] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF8F5] border-b border-[#E8E2D9] text-[#6E655E]">
                    <th className="py-3 px-4 font-semibold">İlçe</th>
                    <th className="py-3 px-4 font-semibold">Mahalle</th>
                    <th className="py-3 px-4 font-semibold">Durum</th>
                    <th className="py-3 px-4 font-semibold">Ek Teslimat Ücreti (TL)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE2]">
                  {filtered.map((z) => (
                    <tr key={z.id} className={!z.is_active ? 'bg-stone-50/60' : ''}>
                      <td className="py-3 px-4 font-medium text-[#1C1917]">{z.district}</td>
                      <td className="py-3 px-4 text-[#1C1917]">{z.neighborhood}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => void handleToggle(z)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            z.is_active
                              ? 'bg-[#E6EFEA] text-[#1F3B2E] border-[#B7CFC3]'
                              : 'bg-stone-100 text-stone-600 border-stone-300'
                          }`}
                        >
                          {z.is_active ? 'Aktif' : 'Pasif'}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            defaultValue={z.delivery_fee}
                            onBlur={(e) => {
                              const val = Number(e.target.value)
                              if (Number.isFinite(val) && val !== z.delivery_fee) {
                                void handleFeeChange(z, val)
                              }
                            }}
                            aria-label={`${z.neighborhood} teslimat ücreti`}
                            className="w-24 h-8 px-2.5 rounded-lg border border-[#E8E2D9] bg-[#FAF8F5] tabular-nums"
                          />
                          <span className="text-[#6E655E] tabular-nums">
                            ({z.delivery_fee > 0 ? formatTRY(z.delivery_fee) : 'Ücretsiz'})
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
