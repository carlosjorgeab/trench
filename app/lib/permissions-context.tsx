'use client'

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { useAppUser } from './user-context'

export interface ModulePermissionAccess {
  modulo: string
  visualizar: boolean
  criar: boolean
  editar: boolean
  deletar: boolean
  exportar: boolean
}

interface PermissionContextValue {
  permissions: Record<string, ModulePermissionAccess>
  loading: boolean
  error: string | null
  loaded: boolean
  can: (modulo: string, action: 'visualizar' | 'criar' | 'editar' | 'deletar' | 'exportar') => boolean
  refreshPermissions: () => Promise<void>
}

const PermissionContext = createContext<PermissionContextValue | null>(null)

const ADMIN_PERFIS = ['admin_sistema', 'admin', 'admin_empresa']

const ADMIN_MODULES: Record<string, ModulePermissionAccess> = {
  dashboard: { modulo: 'dashboard', visualizar: true, criar: true, editar: true, deletar: true, exportar: true },
  financeiro: { modulo: 'financeiro', visualizar: true, criar: true, editar: true, deletar: true, exportar: true },
  prestacao: { modulo: 'prestacao', visualizar: true, criar: true, editar: true, deletar: true, exportar: true },
  cotacao: { modulo: 'cotacao', visualizar: true, criar: true, editar: true, deletar: true, exportar: true },
  cadastros: { modulo: 'cadastros', visualizar: true, criar: true, editar: true, deletar: true, exportar: true },
  acesso: { modulo: 'acesso', visualizar: true, criar: true, editar: true, deletar: true, exportar: true },
  configuracao: { modulo: 'configuracao', visualizar: true, criar: true, editar: true, deletar: true, exportar: true },
}

function isAdminPerfil(perfil: string | null | undefined): boolean {
  return Boolean(perfil && ADMIN_PERFIS.includes(perfil))
}

export function PermissionProvider({ children }: { children: ReactNode }) {
  const { appUser } = useAppUser()
  const [permissions, setPermissions] = useState<Record<string, ModulePermissionAccess>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)

  const refreshPermissions = useCallback(async () => {
    if (!appUser?.id) {
      setPermissions({})
      setError(null)
      setLoaded(false)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      if (isAdminPerfil(appUser.perfil)) {
        setPermissions(ADMIN_MODULES)
        setLoaded(true)
        return
      }

      const response = await fetch(`/api/permissoes?usuario_id=${encodeURIComponent(appUser.id)}`, { cache: 'no-store' })
      const json = await response.json()

      if (!response.ok || !json.success) {
        setError(json.error || 'Erro ao carregar permissões')
        setPermissions({})
        setLoaded(true)
        return
      }

      const mapped: Record<string, ModulePermissionAccess> = {}
      for (const permission of json.data || []) {
        mapped[permission.modulo] = {
          modulo: permission.modulo,
          visualizar: Boolean(permission.visualizar),
          criar: Boolean(permission.criar),
          editar: Boolean(permission.editar),
          deletar: Boolean(permission.deletar),
          exportar: Boolean(permission.exportar),
        }
      }
      setPermissions(mapped)
      setLoaded(true)
    } catch (err: any) {
      setError(err?.message || 'Erro inesperado ao carregar permissões')
      setPermissions({})
      setLoaded(true)
    } finally {
      setLoading(false)
    }
  }, [appUser])

  useEffect(() => {
    void refreshPermissions()
  }, [refreshPermissions])

  const can = useCallback((modulo: string, action: 'visualizar' | 'criar' | 'editar' | 'deletar' | 'exportar') => {
    return Boolean(permissions[modulo]?.[action])
  }, [permissions])

  return (
    <PermissionContext.Provider value={{ permissions, loading, error, loaded, can, refreshPermissions }}>
      {children}
    </PermissionContext.Provider>
  )
}

export function usePermissions() {
  const context = useContext(PermissionContext)
  if (!context) throw new Error('usePermissions must be used within PermissionProvider')
  return context
}
