import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { autorizarRequisicao, Modulo, type ResultadoAutorizacao } from '@/lib/api-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

const MODULO_ACESSO: Modulo = 'acesso'

async function autorizar(request: NextRequest, acao: 'visualizar'): Promise<ResultadoAutorizacao> {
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

// GET /api/grupos-empresariais/empresas?grupo_id=X - lista empresas de um grupo
export async function GET(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'visualizar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const adminResp = exigeAdminSistema(auth)
    if (adminResp) return adminResp

    const { searchParams } = new URL(request.url)
    const grupoId = searchParams.get('grupo_id')

    if (!grupoId) {
      return NextResponse.json({ success: false, error: 'grupo_id é obrigatório' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('empresas')
      .select('id, nome, cnpj, email, tipo_empresa, ativo')
      .eq('grupo_empresarial_id', grupoId)
      .order('nome', { ascending: true })

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Erro ao buscar empresas do grupo: ' + error.message }, { status: 500 })
  }
}
