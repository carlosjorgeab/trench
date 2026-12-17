'use client'

import { ReactNode, useEffect } from 'react'
import { useThemeConfig } from './theme-config-context'
import { useSingleSession, initSessionConfigs } from './single-session-hook'

interface SingleSessionProviderProps {
  children: ReactNode
}

export function SingleSessionProvider({ children }: SingleSessionProviderProps) {
  const { config } = useThemeConfig()
  const { validateSession, registerSession, revokeSession } = useSingleSession(config.enableSingleSession)

  // Carrega as configurações de sessão (session_timeout, disable_multi_login)
  // do banco para o localStorage assim que o usuário estiver autenticado.
  useEffect(() => {
    initSessionConfigs()
  }, [])

  // O hook já gerencia o registro e validação automática via useEffect interno
  // Este provider apenas garante que o hook seja inicializado no contexto correto

  return <>{children}</>
}