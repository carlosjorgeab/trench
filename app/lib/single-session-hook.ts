'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''

const supabase = createClient(supabaseUrl, supabaseAnonKey)

const SESSION_ID_KEY = 'trench_session_id'

/** Gera (ou recupera) o sessionId desta aba. */
function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return ''
  let id = window.localStorage.getItem(SESSION_ID_KEY)
  if (!id) {
    id = (window.crypto?.randomUUID?.() as string) || Math.random().toString(36).slice(2) + Date.now().toString(36)
    window.localStorage.setItem(SESSION_ID_KEY, id)
  }
  return id
}

function getConfigBool(chave: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback
  const val = window.localStorage.getItem(chave)
  if (val === null) return fallback
  return val === 'true' || val === true.toString()
}

function getConfigString(chave: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  return window.localStorage.getItem(chave) || fallback
}

/** Busca as configurações do sistema e as guarda em localStorage. */
export async function initSessionConfigs(): Promise<void> {
  if (typeof window === 'undefined') return
  try {
    const { data: configs } = await supabase.from('configuracoes_sistema').select('chave, valor')
    if (configs) {
      configs.forEach((c: any) => {
        window.localStorage.setItem(c.chave, String(c.valor))
      })
    }
  } catch (e) {
    console.error('Erro ao buscar configurações de sessão:', e)
  }
}

/** Busca as configurações do sistema e as guarda em localStorage. */
export interface SingleSessionReturn {
  sessionId: string
  registerSession: (userId: string) => Promise<void>
  revokeSession: (userId: string) => Promise<void>
  validateSession: (userId: string) => Promise<boolean>
}

/**
 * Sessão única por usuário.
 *
 * Quando `disable_multi_login` está ativo (localStorage), o `current_session_id`
 * gravado no banco passa a ser a fonte da verdade. Se outro dispositivo fizer
 * login, o valor muda e esta aba detecta a alteração, forçando o logout.
 */
export function useSingleSession(enabled: boolean = false): SingleSessionReturn {
  const router = useRouter()
  const [sessionId, setSessionId] = useState<string>('')
  const lastActivityRef = useRef<number>(Date.now())

  useEffect(() => {
    setSessionId(getOrCreateSessionId())
  }, [])

  const registerSession = useCallback(async (userId: string) => {
    const id = getOrCreateSessionId()
    setSessionId(id)
    await supabase
      .from('usuarios')
      .update({ current_session_id: id, last_activity_at: new Date().toISOString() })
      .eq('id', userId)
  }, [])

  const revokeSession = useCallback(async (userId: string) => {
    await supabase
      .from('usuarios')
      .update({ current_session_id: null })
      .eq('id', userId)
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(SESSION_ID_KEY)
    }
  }, [])

  const logout = useCallback(async () => {
    await supabase.auth.signOut()
    if (typeof window !== 'undefined') {
      window.localStorage.clear()
    }
    router.push('/auth/login?error=sessao_expirada')
  }, [router])

  // Verificação periódica de sessão única (a cada 30s)
  useEffect(() => {
    if (!enabled || !sessionId) return
    let cancelled = false

    const checkSession = async () => {
      if (cancelled) return
      const multiLoginDisabled = getConfigBool('disable_multi_login', false)
      if (!multiLoginDisabled) return

      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data: userData } = await supabase
          .from('usuarios')
          .select('current_session_id')
          .eq('id', user.id)
          .maybeSingle()

        if (userData?.current_session_id && userData.current_session_id !== sessionId) {
          alert('Sua conta foi acessada em outro dispositivo. Você foi deslogado.')
          await logout()
        }
      } catch (error) {
        console.error('Erro ao validar sessão:', error)
      }
    }

    const interval = setInterval(checkSession, 30000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [enabled, sessionId, logout])

  // Monitor de inatividade (verifica a cada 10s)
  useEffect(() => {
    if (!enabled || !sessionId) return
    let cancelled = false
    let lastActivity = Date.now()
    lastActivityRef.current = lastActivity

    const updateActivity = () => {
      lastActivity = Date.now()
      lastActivityRef.current = lastActivity
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') updateActivity()
    }

    window.addEventListener('mousemove', updateActivity)
    window.addEventListener('keydown', updateActivity)
    window.addEventListener('click', updateActivity)
    window.addEventListener('scroll', updateActivity, { passive: true })
    window.addEventListener('touchstart', updateActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)

    const timeoutChecker = setInterval(async () => {
      if (cancelled) return
      const timeoutMinutes = parseInt(getConfigString('session_timeout', '30'), 10)
      const timeoutMs = timeoutMinutes * 60 * 1000

      if (Date.now() - lastActivity >= timeoutMs) {
        clearInterval(timeoutChecker)
        // Atualiza o cookie de expiração do middleware
        document.cookie = 'trench_session_expiry=0; path=/; max-age=0'
        try {
          const { data: { user } } = await supabase.auth.getUser()
          if (user) {
            await supabase.from('usuarios').update({ current_session_id: null }).eq('id', user.id)
          }
          await supabase.auth.signOut()
        } catch (error) {
          console.error('Erro ao encerrar sessão por inatividade:', error)
        }
        if (typeof window !== 'undefined') window.localStorage.clear()
        alert(`Sua sessão foi encerrada automaticamente por inatividade (${timeoutMinutes} minutos).`)
        router.push('/auth/login?error=sessao_expirada')
      }

      // Atualiza last_activity_at periodicamente (a cada ~1 minuto)
      if (Date.now() - lastActivityRef.current < 60000) {
        try {
          const { data: { user } } = await supabase.auth.getUser()
          if (user) {
            await supabase
              .from('usuarios')
              .update({ last_activity_at: new Date().toISOString() })
              .eq('id', user.id)
          }
        } catch {
          // ignorar erros silenciosos de atualização de atividade
        }
      }
    }, 10000)

    return () => {
      cancelled = true
      window.removeEventListener('mousemove', updateActivity)
      window.removeEventListener('keydown', updateActivity)
      window.removeEventListener('click', updateActivity)
      window.removeEventListener('scroll', updateActivity)
      window.removeEventListener('touchstart', updateActivity)
      document.removeEventListener('visibilitychange', onVisibility)
      clearInterval(timeoutChecker)
    }
  }, [enabled, sessionId, router])

  const validateSession = useCallback(async (userId: string): Promise<boolean> => {
    try {
      const { data: userData } = await supabase
        .from('usuarios')
        .select('current_session_id')
        .eq('id', userId)
        .maybeSingle()
      if (userData?.current_session_id && userData.current_session_id !== getOrCreateSessionId()) {
        return false
      }
      return true
    } catch {
      return true
    }
  }, [])

  return { sessionId, registerSession, revokeSession, validateSession }
}