import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

export type PermissionAction = 'visualizar' | 'criar' | 'editar' | 'deletar' | 'exportar'

export const ADMIN_PERFIS = ['admin_sistema', 'admin', 'admin_empresa']

export function isAdminPerfil(perfil: string | null | undefined): boolean {
  return Boolean(perfil && ADMIN_PERFIS.includes(perfil))
}

export interface PermissionValidationResult {
  allowed: boolean
  user: { id: string; perfil: string; ativo: boolean } | null
  error?: string
  response?: NextResponse
}

export async function validateUserAccess(
  userId: string
): Promise<PermissionValidationResult> {
  if (!userId) {
    return {
      allowed: false,
      user: null,
      error: 'Usuário não identificado.',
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
      user: null,
      error: `Não foi possível validar o usuário: ${userError.message}`,
      response: NextResponse.json(
        { success: false, error: 'Não foi possível validar o usuário.', details: userError.message },
        { status: 500 }
      ),
    }
  }

  if (!user) {
    return {
      allowed: false,
      user: null,
      error: 'Usuário inativo ou não encontrado.',
      response: NextResponse.json(
        { success: false, error: 'Usuário inativo ou não encontrado.' },
        { status: 403 }
      ),
    }
  }

  return { allowed: true, user }
}

export async function requirePermission(
  userId: string,
  modulo: string,
  action: PermissionAction
): Promise<{ allowed: true; user: { id: string; perfil: string; ativo: boolean } } | { allowed: false; response: NextResponse }> {
  const access = await validateUserAccess(userId)

  if (!access.allowed || !access.user) {
    return {
      allowed: false,
      response: access.response || NextResponse.json(
        { success: false, error: access.error || 'Acesso negado.' },
        { status: 401 }
      ),
    }
  }

  const user = access.user

  if (isAdminPerfil(user.perfil)) {
    return { allowed: true, user }
  }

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

  return { allowed: true, user }
}

export async function getUserPermissions(
  userId: string
): Promise<{ success: boolean; permissions: Record<string, any>; error?: string }> {
  if (!userId) {
    return { success: false, permissions: {}, error: 'Usuário não identificado.' }
  }

  const { data: user, error: userError } = await supabase
    .from('usuarios')
    .select('id, perfil, ativo')
    .eq('id', userId)
    .maybeSingle()

  if (userError || !user) {
    return { success: false, permissions: {}, error: 'Usuário não encontrado.' }
  }

  if (!user.ativo) {
    return { success: false, permissions: {}, error: 'Usuário inativo.' }
  }

  if (isAdminPerfil(user.perfil)) {
    const modulos = [
      'dashboard', 'financeiro', 'prestacao', 'cotacao',
      'cadastros', 'acesso', 'configuracao'
    ]
    const permissions: Record<string, any> = {}
    for (const modulo of modulos) {
      permissions[modulo] = {
        modulo,
        visualizar: true,
        criar: true,
        editar: true,
        deletar: true,
        exportar: true,
      }
    }
    return { success: true, permissions }
  }

  const { data: permissoes, error: permError } = await supabase
    .from('permissoes')
    .select('*')
    .eq('usuario_id', userId)
    .order('modulo', { ascending: true })

  if (permError) {
    return { success: false, permissions: {}, error: permError.message }
  }

  const permissions: Record<string, any> = {}
  for (const p of (permissoes || [])) {
    permissions[p.modulo] = {
      modulo: p.modulo,
      visualizar: Boolean(p.visualizar),
      criar: Boolean(p.criar),
      editar: Boolean(p.editar),
      deletar: Boolean(p.deletar),
      exportar: Boolean(p.exportar),
    }
  }

  return { success: true, permissions }
}
