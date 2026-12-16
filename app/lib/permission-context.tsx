'use client'

import { createContext, useContext, useState, ReactNode, useCallback, useEffect } from 'react'
import { useAppUser } from './user-context'
import { createClient } from '@supabase/supabase-js'
import { useSupabase } from './supabase-context'

export interface ModulePermission {
  modulo: string
  visualizar: boolean
  criar: boolean
  editar: boolean
  excluir: boolean
  exportar: boolean
}

interface PermissionContextType {
  permissions: ModulePermission[]
  loadingPermissions: boolean
  refreshPermissions: (usuarioId: string) => Promise<void>
  hasPermission: (modulo: string, acao: 'visualizar' | 'criar' | 'editar' | 'excluir' | 'exportar') => boolean
  getModulePermissions: (modulo: string) => ModulePermission | null
  isSystemAdmin: boolean
}

const PermissionContext = createContext<PermissionContextType | null>(null)

export function PermissionProvider({ children }: { children: ReactNode }) {
  const { appUser } = useAppUser()
  const { supabase } = useSupabase()
  const [permissions, setPermissions] = useState<ModulePermission[]>([])
  const [loadingPermissions, setLoadingPermissions] = useState(false)

  const isSystemAdmin = appUser?.perfil === 'admin_sistema'

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession()
      if (error || !session?.access_token) {
        return { 'Content-Type': 'application/json' }
      }
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      }
    } catch (e) {
      console.error('Erro ao obter token:', e)
      return { 'Content-Type': 'application/json' }
    }
  }, [supabase])

  const refreshPermissions = useCallback(async (usuarioId: string) => {
    if (!usuarioId) {
      setPermissions([])
      return
    }
    setLoadingPermissions(true)
    try {
      // admin_sistema tem todas as permissões em todos os módulos
      if (isSystemAdmin) {
        const modulos = ['dashboard', 'financeiro', 'prestacao', 'cotacao', 'cadastros', 'acesso', 'configuracao']
        setPermissions(modulos.map((m) => ({
          modulo: m,
          visualizar: true,
          criar: true,
          editar: true,
          excluir: true,
          exportar: true,
        })))
        return
      }

      const headers = await getAuthHeaders()
      const res = await fetch(`/api/permissoes?usuario_id=${encodeURIComponent(usuarioId)}`, {
        headers,
        cache: 'no-store',
      })
      if (!res.ok) {
        setPermissions([])
        return
      }
      const json = await res.json()
      if (json.success && json.data) {
        setPermissions(json.data.map((p: any) => ({
          modulo: p.modulo,
          visualizar: p.visualizar ?? false,
          criar: p.criar ?? false,
          editar: p.editar ?? false,
          excluir: p.deletar ?? p.excluir ?? false,
          exportar: p.exportar ?? false,
        })))
      } else {
        setPermissions([])
      }
    } catch (error) {
      console.error('Erro ao carregar permissões:', error)
      setPermissions([])
    } finally {
      setLoadingPermissions(false)
    }
  }, [isSystemAdmin, getAuthHeaders])

  // Carrega permissões automaticamente quando o usuário muda
  useEffect(() => {
    if (appUser?.id) {
      refreshPermissions(appUser.id)
    } else {
      setPermissions([])
    }
  }, [appUser?.id, refreshPermissions])

  const hasPermission = useCallback((modulo: string, acao: 'visualizar' | 'criar' | 'editar' | 'excluir' | 'exportar'): boolean => {
    if (isSystemAdmin) return true
    const perm = permissions.find((p) => p.modulo === modulo)
    if (!perm) return false
    return perm[acao]
  }, [permissions, isSystemAdmin])

  const getModulePermissions = useCallback((modulo: string): ModulePermission | null => {
    if (isSystemAdmin) {
      return { modulo, visualizar: true, criar: true, editar: true, excluir: true, exportar: true }
    }
    return permissions.find((p) => p.modulo === modulo) || null
  }, [permissions, isSystemAdmin])

  return (
    <PermissionContext.Provider value={{
      permissions,
      loadingPermissions,
      refreshPermissions,
      hasPermission,
      getModulePermissions,
      isSystemAdmin,
    }}>
      {children}
    </PermissionContext.Provider>
  )
}

export function usePermission() {
  const context = useContext(PermissionContext)
  if (!context) {
    throw new Error('usePermission must be used within PermissionProvider')
  }
  return context
}
