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

    // Usuário só vê empresas da sua empresa (salvo admin_sistema)
    if (!auth.isSystemAdmin) {
      const { data, error } = await supabase
        .from('empresas')
        .select('*')
        .eq('id', auth.empresaId)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ success: true, data })
    }

    const { data, error } = await supabase
      .from('empresas')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error fetching empresas:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao buscar empresas' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'criar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const body = await request.json()

    // Usuário não-admin só pode criar empresas vinculadas à sua própria empresa
    const empresaId = auth.isSystemAdmin ? (body.empresa_id || null) : auth.empresaId

    const { data, error } = await supabase
      .from('empresas')
      .insert([{ ...body, empresa_id: empresaId }])
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error) {
    console.error('Error creating empresas:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao criar empresas' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'editar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const body = await request.json()
    const { id, ...updateData } = body

    if (!auth.isSystemAdmin && id !== auth.empresaId?.toString()) {
      return NextResponse.json(
        { success: false, error: 'Você só pode editar a empresa vinculada ao seu usuário.' },
        { status: 403 }
      )
    }

    const { data, error } = await supabase
      .from('empresas')
      .update(updateData)
      .eq('id', id)
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error) {
    console.error('Error updating empresas:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao atualizar empresas' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'deletar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!auth.isSystemAdmin && id !== auth.empresaId?.toString()) {
      return NextResponse.json(
        { success: false, error: 'Você só pode deletar a empresa vinculada ao seu usuário.' },
        { status: 403 }
      )
    }

    const { error } = await supabase
      .from('empresas')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting empresas:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao deletar empresas' },
      { status: 500 }
    )
  }
}
