/**
 * Utilitário de autenticação e autorização para as API Routes do Trench Finance.
 *
 * Todas as API routes usam a SUPABASE_SERVICE_KEY (bypass de RLS), portanto é
 * responsabilidade de cada rota validar:
 *  (a) que o usuário está autenticado (Sessão Supabase válida),
 *  (b) que o usuário pertence à empresa informada (ou é admin_sistema),
 *  (c) que o usuário tem permissão no módulo correspondente (tabela permissoes).
 *
 * Uso típico:
 *
 *   const auth = await autorizarRequisicao(request, { modulo: 'financeiro', acao: 'criar' })
 *   if (!auth.autorizado) return auth.resposta // 401/403 com erro
 *   const empresaId = auth.empresaId // usar nos filtros de dados
 *
 * O `empresaId` vem do corpo/query params da requisição e é validado contra o
 * usuário autenticado. Se o usuário for `admin_sistema`, não há restrição de empresa.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || ''

const supabase = createClient(supabaseUrl, supabaseAnonKey)
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

// Módulos reconhecidos pelo sistema (conforme tabela modulos / matriz de permissoes)
export const MODULOS = [
  'dashboard',
  'financeiro',
  'prestacao',
  'cotacao',
  'cadastros',
  'relatorios',
  'acesso',
  'configuracao',
] as const

export type Modulo = (typeof MODULOS)[number]

export type Acao = 'visualizar' | 'criar' | 'editar' | 'deletar' | 'exportar'

export interface ResultadoAutorizacao {
  autorizado: boolean
  resposta?: NextResponse
  usuarioId?: string
  empresaId?: number | null
  isSystemAdmin?: boolean
  perfil?: string | null
}

/**
 * Extrai o token de sessão do header Authorization ou do cookie.
 */
function extrairToken(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7)
  }
  const cookie = request.cookies.get('sb-access-token')?.value
  if (cookie) return cookie
  return null
}

/**
 * Valida a sessão do usuário via Supabase (verifica o token no cookie Authorization).
 */
async function getUsuarioAutenticado(request: NextRequest): Promise<{ id: string; email: string } | null> {
  const token = extrairToken(request)
  if (!token) return null

  // Usar o cliente anon para validar o token do usuário (não bypassa RLS)
  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data?.user) return null

  return { id: data.user.id, email: data.user.email || '' }
}

/**
 * Busca dados do usuário (perfil, empresa_id) na tabela usuarios.
 */
async function getAppUser(usuarioId: string): Promise<{ perfil: string | null; empresa_id: number | null; ativo: boolean } | null> {
  const { data, error } = await supabaseAdmin
    .from('usuarios')
    .select('perfil, empresa_id, ativo')
    .eq('id', usuarioId)
    .maybeSingle()

  if (error || !data) return null
  return { perfil: data.perfil || null, empresa_id: data.empresa_id ?? null, ativo: data.ativo ?? false }
}

/**
 * Verifica se o usuário tem a permissão de ação no módulo informado.
 */
async function temPermissao(
  usuarioId: string,
  modulo: Modulo,
  acao: Acao
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from('permissoes')
    .select(acao as string)
    .eq('usuario_id', usuarioId)
    .eq('modulo', modulo)
    .maybeSingle()

  if (error || !data) return false
  return !!(data as any)[acao]
}

/**
 * Middleware de autorização para API Routes.
 *
 * @param request Requisição Next.js
 * @param opts.modulo Módulo do sistema (para checar matriz de permissões)
 * @param opts.acao Ação pretendida (visualizar|criar|editar|deletar|exportar)
 * @param opts.empresaIdOverride ID da empresa informado na requisição (opcional).
 *                               Se omitido, tenta ler de query param `empresa_id` ou corpo.
 * @param opts.exigirEmpresa Se true, rejeita usuários sem empresa vinculada (salvo admin_sistema)
 */
export async function autorizarRequisicao(
  request: NextRequest,
  opts: {
    modulo?: Modulo
    acao?: Acao
    empresaIdOverride?: number | null
    exigirEmpresa?: boolean
  }
): Promise<ResultadoAutorizacao> {
  const { modulo, acao, empresaIdOverride, exigirEmpresa = true } = opts

  const usuario = await getUsuarioAutenticado(request)
  if (!usuario) {
    return {
      autorizado: false,
      resposta: NextResponse.json(
        { success: false, error: 'Não autenticado. Faça login novamente.' },
        { status: 401 }
      ),
    }
  }

  const appUser = await getAppUser(usuario.id)
  if (!appUser) {
    return {
      autorizado: false,
      resposta: NextResponse.json(
        { success: false, error: 'Usuário não cadastrado no sistema.' },
        { status: 401 }
      ),
    }
  }

  if (!appUser.ativo) {
    return {
      autorizado: false,
      resposta: NextResponse.json(
        { success: false, error: 'Sua conta está inativa. Entre em contato com o administrador.' },
        { status: 403 }
      ),
    }
  }

  const isSystemAdmin = appUser.perfil === 'admin_sistema'

  // Resolver empresa_id da requisição
  let empresaId = empresaIdOverride ?? null
  if (!empresaId) {
    try {
      const url = new URL(request.url)
      const q = url.searchParams.get('empresa_id')
      if (q) empresaId = parseInt(q, 10) || null
    } catch {
      // ignorar
    }
  }

  // Valida pertencimento à empresa
  if (!isSystemAdmin) {
    if (exigirEmpresa && !appUser.empresa_id && !empresaId) {
      return {
        autorizado: false,
        resposta: NextResponse.json(
          { success: false, error: 'Usuário não vinculado a nenhuma empresa.' },
          { status: 403 }
        ),
      }
    }

    // Se a requisição informou empresa_id diferente da corrente, verificar vínculo via usuario_empresas
    if (empresaId !== null && empresaId !== undefined && appUser.empresa_id !== null && empresaId !== appUser.empresa_id) {
      const { data: vinculo } = await supabaseAdmin
        .from('usuario_empresas')
        .select('empresa_id')
        .eq('usuario_id', usuario.id)
        .eq('empresa_id', empresaId)
        .maybeSingle()

      if (!vinculo) {
        return {
          autorizado: false,
          resposta: NextResponse.json(
            { success: false, error: 'Empresa informada não confere com as empresas vinculadas ao usuário.' },
            { status: 403 }
          ),
        }
      }
      // Usuário está acessando uma empresa vinculada (não a corrente)
      empresaId = empresaId
    } else {
      empresaId = appUser.empresa_id ?? empresaId ?? null
    }
  }

  // Verificar permissão no módulo (se informado)
  // admin_empresa (responsável pela empresa) tem acesso ao cadastro de usuários (módulo acesso)
  const isAdminEmpresa = appUser.perfil === 'admin_empresa'
  const moduloAcessoLivre = modulo === 'acesso' && isAdminEmpresa
  if (modulo && acao && !isSystemAdmin && !moduloAcessoLivre) {
    const permitido = await temPermissao(usuario.id, modulo, acao)
    if (!permitido) {
      return {
        autorizado: false,
        resposta: NextResponse.json(
          { success: false, error: `Você não tem permissão de ${acao} no módulo "${modulo}".` },
          { status: 403 }
        ),
      }
    }
  }

  return {
    autorizado: true,
    usuarioId: usuario.id,
    empresaId,
    isSystemAdmin,
    perfil: appUser.perfil,
  }
}

/**
 * Extrai empresa_id do corpo da requisição (para POST/PUT/PATCH) sem consumir o body.
 * Nota: isso apenas lê os searchParams; o corpo deve ser lido normalmente na rota.
 */
export function getEmpresaIdDoBodyOuQuery(request: NextRequest): number | null {
  try {
    const url = new URL(request.url)
    const q = url.searchParams.get('empresa_id')
    if (q) return parseInt(q, 10) || null
  } catch {
    // ignorar
  }
  return null
}
