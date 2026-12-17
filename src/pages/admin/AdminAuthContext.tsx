import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiRequest } from '../../lib/api'

export interface AdminUser {
  id: number
  name: string
  email: string
  totpEnabled: boolean
}

interface AdminAuthState {
  loading: boolean
  setupRequired: boolean
  authenticated: boolean
  admin: AdminUser | null
  refreshStatus: () => Promise<void>
}

const AdminAuthContext = createContext<AdminAuthState | null>(null)

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [setupRequired, setSetupRequired] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [admin, setAdmin] = useState<AdminUser | null>(null)

  const refreshStatus = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest<{
        setupRequired: boolean
        authenticated: boolean
        admin: AdminUser | null
      }>('/api/admin/auth/status')
      setSetupRequired(res.setupRequired)
      setAuthenticated(res.authenticated)
      setAdmin(res.admin)
    } catch {
      setAuthenticated(false)
      setAdmin(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshStatus()
  }, [refreshStatus])

  return (
    <AdminAuthContext.Provider
      value={{ loading, setupRequired, authenticated, admin, refreshStatus }}
    >
      {children}
    </AdminAuthContext.Provider>
  )
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) throw new Error('useAdminAuth AdminAuthProvider içinde kullanılmalıdır.')
  return ctx
}
