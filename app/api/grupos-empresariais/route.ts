import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { autorizarRequisicao, Modulo, type ResultadoAutorizacao } from '@/lib/api-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

const MODULO_CADASTROS: Modulo = 'cadastros'

async function autorizar(request: NextRequest, acao: 'visualizar' | 'criar' | 'editar' | 'deletar'): Promise<ResultadoAutorizacao> {
  return await autorizarRequisicao(request, { modulo: MODULO_CADASTROS, acao })
}

function responderSeNaoAutenticado(auth: ResultadoAutorizacao): NextResponse | null {
  if ('resposta' in auth && auth.resposta) return auth.resposta
  if (!auth.autorizado) {
    return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 403 })
  }
  return null
}

export async function GET(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'visualizar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const { searchParams } = new URL(request.url)
    const ativo = searchParams.get('ativo')

    let query = supabase.from('grupos_empresariais').select('*')

    if (ativo !== null) {
      query = query.eq('ativo', ativo === 'true')
    }

    const { data, error } = await query.order('nome', { ascending: true })

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('Error fetching grupos_empresariais:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao buscar grupos empresariais' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'criar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    // Apenas admin_sistema pode criar grupos empresariais
    if (!auth.isSystemAdmin) {
      return NextResponse.json(
        { success: false, error: 'Apenas o administrador do sistema pode criar grupos empresariais.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { nome, cnpj, email, imagem, ativo = true } = body

    if (!nome) {
      return NextResponse.json(
        { success: false, error: 'Nome do grupo empresarial é obrigatório.' },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from('grupos_empresariais')
      .insert([{ nome, cnpj, email, imagem, ativo }])
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error: any) {
    console.error('Error creating grupo empresarial:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao criar grupo empresarial' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'editar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    // Apenas admin_sistema pode editar grupos empresariais
    if (!auth.isSystemAdmin) {
      return NextResponse.json(
        { success: false, error: 'Apenas o administrador do sistema pode editar grupos empresariais.' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { id, ...updateData } = body

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID do grupo é obrigatório.' },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from('grupos_empresariais')
      .update(updateData)
      .eq('id', id)
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error: any) {
    console.error('Error updating grupo empresarial:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao atualizar grupo empresarial' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'deletar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    // Apenas admin_sistema pode deletar grupos empresariais
    if (!auth.isSystemAdmin) {
      return NextResponse.json(
        { success: false, error: 'Apenas o administrador do sistema pode deletar grupos empresariais.' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID do grupo é obrigatório.' },
        { status: 400 }
      )
    }

    const { error } = await supabase.from('grupos_empresariais').delete().eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error deleting grupo empresarial:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao deletar grupo empresarial' },
      { status: 500 }
    )
  }
}
