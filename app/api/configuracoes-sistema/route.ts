import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { autorizarRequisicao, Modulo, type ResultadoAutorizacao } from '@/lib/api-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

const MODULO_ACESSO: Modulo = 'acesso'

async function autorizar(request: NextRequest, acao: 'visualizar' | 'criar' | 'editar' | 'deletar'): Promise<ResultadoAutorizacao> {
  return await autorizarRequisicao(request, { modulo: MODULO_ACESSO, acao })
}

function responderSeNaoAutenticado(auth: ResultadoAutorizacao): NextResponse | null {
  if ('resposta' in auth && auth.resposta) return auth.resposta
  if (!auth.autorizado) {
    return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 403 })
  }
  return null
}

function exigeAdminSistema(auth: ResultadoAutorizacao): NextResponse | null {
  if (auth.perfil !== 'admin_sistema') {
    return NextResponse.json({ success: false, error: 'Acesso restrito a admin_sistema.' }, { status: 403 })
  }
  return null
}

// GET /api/configuracoes-sistema - busca configurações do sistema
export async function GET(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'visualizar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const { data, error } = await supabase
      .from('configuracoes_sistema')
      .select('*')

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Erro ao buscar configurações: ' + error.message }, { status: 500 })
  }
}

// PUT /api/configuracoes-sistema - salva/atualiza configurações de sessão
export async function PUT(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'editar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const adminResp = exigeAdminSistema(auth)
    if (adminResp) return adminResp

    const body = await request.json()
    const { session_timeout, disable_multi_login } = body

    const updates = []
    if (session_timeout !== undefined) {
      updates.push({ chave: 'session_timeout', valor: String(session_timeout) })
    }
    if (disable_multi_login !== undefined) {
      updates.push({ chave: 'disable_multi_login', valor: String(disable_multi_login) })
    }

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: 'Nenhuma configuração para atualizar' }, { status: 400 })
    }

    for (const update of updates) {
      await supabase
        .from('configuracoes_sistema')
        .upsert({ chave: update.chave, valor: update.valor }, { onConflict: 'chave' })
    }

    return NextResponse.json({ success: true, updated: updates })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Erro ao salvar configurações: ' + error.message }, { status: 500 })
  }
}
