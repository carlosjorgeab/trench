import { SupabaseClient } from '@supabase/supabase-js'

/**
 * Obtém cabeçalhos HTTP autenticados válidos para requisições fetch nas API Routes.
 * Garante que o token seja renovado (refresh) caso tenha expirado recentemente.
 */
export async function getValidAuthHeader(supabase: SupabaseClient): Promise<Record<string, string>> {
  try {
    let { data: { session }, error } = await supabase.auth.getSession()

    // Se houver erro ou sessão expirada/prestes a expirar (menos de 1 minuto), renova
    if (error || !session || (session.expires_at && session.expires_at * 1000 < Date.now() + 60000)) {
      const { data: refreshData } = await supabase.auth.refreshSession()
      if (refreshData?.session) {
        session = refreshData.session
      }
    }

    if (session?.access_token) {
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      }
    }
  } catch (e) {
    console.error('Erro ao obter token de autenticação:', e)
  }

  return { 'Content-Type': 'application/json' }
}
