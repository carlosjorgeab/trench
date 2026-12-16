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

// Somente admin_sistema pode gerenciar grupos empresariais
function exigeAdminSistema(auth: ResultadoAutorizacao): NextResponse | null {
  if (auth.perfil !== 'admin_sistema') {
    return NextResponse.json({ success: false, error: 'Acesso restrito a admin_sistema.' }, { status: 403 })
  }
  return null
}

export async function GET(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'visualizar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const adminResp = exigeAdminSistema(auth)
    if (adminResp) return adminResp

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    let query = supabase.from('grupos_empresariais').select('*')

    if (id) {
      query = (query as any).eq('id', id)
    }

    const { data, error } = await (query as any).order('created_at', { ascending: false })
    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Erro ao buscar grupos empresariais: ' + error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'criar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const adminResp = exigeAdminSistema(auth)
    if (adminResp) return adminResp

    const body = await request.json()
    const { nome, cnpj, email, imagem, ativo = true } = body

    if (!nome) {
      return NextResponse.json({ success: false, error: 'Nome é obrigatório' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('grupos_empresariais')
      .insert([{ nome, cnpj, email, imagem, ativo }])
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Erro ao criar grupo empresarial: ' + error.message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'editar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const adminResp = exigeAdminSistema(auth)
    if (adminResp) return adminResp

    const body = await request.json()
    const { id, ...updateData } = body

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID é obrigatório' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('grupos_empresariais')
      .update(updateData)
      .eq('id', id)
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Erro ao atualizar grupo empresarial: ' + error.message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'deletar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const adminResp = exigeAdminSistema(auth)
    if (adminResp) return adminResp

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID é obrigatório' }, { status: 400 })
    }

    const { error } = await supabase
      .from('grupos_empresariais')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Erro ao deletar grupo empresarial: ' + error.message }, { status: 500 })
  }
}
