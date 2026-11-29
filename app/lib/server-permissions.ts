import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

export type PermissionAction = 'visualizar' | 'criar' | 'editar' | 'deletar' | 'exportar'

export async function requirePermission(
  request: NextRequest,
  modulo: string,
  action: PermissionAction
): Promise<{ allowed: true } | { allowed: false; response: NextResponse }> {
  const userId = request.headers.get('x-trench-user-id')
  if (!userId) {
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, error: 'Usuário não identificado.' },
        { status: 401 }
      ),
    }
  }

  const { data: user, error: userError } = await supabase
    .from('usuarios')
    .select('id, perfil, ativo')
    .eq('id', userId)
    .eq('ativo', true)
    .maybeSingle()

  if (userError) {
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, error: 'Não foi possível validar o usuário.', details: userError.message },
        { status: 500 }
      ),
    }
  }

  if (!user) {
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, error: 'Usuário inativo ou não encontrado.' },
        { status: 403 }
      ),
    }
  }

  const isAdmin = user.perfil === 'admin_sistema' || user.perfil === 'admin' || user.perfil === 'admin_empresa'
  if (isAdmin) return { allowed: true }

  const { data: permission, error: permissionError } = await supabase
    .from('permissoes')
    .select('visualizar, criar, editar, deletar, exportar')
    .eq('usuario_id', userId)
    .eq('modulo', modulo)
    .maybeSingle()

  if (permissionError) {
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, error: 'Não foi possível validar permissões.', details: permissionError.message },
        { status: 500 }
      ),
    }
  }

  if (!permission || !permission[action]) {
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, error: 'Permissão negada para esta operação.' },
        { status: 403 }
      ),
    }
  }

  return { allowed: true }
}
