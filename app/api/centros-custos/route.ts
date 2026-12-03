import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { autorizarRequisicao, Modulo, type ResultadoAutorizacao } from '@/lib/api-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

const MODULO_CENTROS_CUSTOS: Modulo = 'cadastros'

async function autorizar(request: NextRequest, acao: 'visualizar' | 'criar' | 'editar' | 'deletar'): Promise<ResultadoAutorizacao> {
  return await autorizarRequisicao(request, { modulo: MODULO_CENTROS_CUSTOS, acao })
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
    const { searchParams } = new URL(request.url)
    const empresaId = searchParams.get('empresa_id') ? parseInt(searchParams.get('empresa_id')!, 10) : null

    if (!empresaId) {
      return NextResponse.json({ success: false, error: 'Empresa não informada.' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('centros_custos')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error fetching centros_custos:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao buscar centros_custos' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'criar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp
    if (!auth.empresaId) {
      return NextResponse.json({ success: false, error: 'Empresa não informada.' }, { status: 400 })
    }

    const body = await request.json()

    const { data, error } = await supabase
      .from('centros_custos')
      .insert([{ ...body, empresa_id: auth.empresaId }])
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error) {
    console.error('Error creating centros_custos:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao criar centros_custos' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'editar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp
    if (!auth.empresaId) {
      return NextResponse.json({ success: false, error: 'Empresa não informada.' }, { status: 400 })
    }

    const body = await request.json()
    const { id, ...updateData } = body

    const { data: existing } = await supabase
      .from('centros_custos')
      .select('empresa_id')
      .eq('id', id)
      .maybeSingle()

    if (!existing || existing.empresa_id !== auth.empresaId) {
      return NextResponse.json(
        { success: false, error: 'Centro de custo não encontrado.' },
        { status: 404 }
      )
    }

    const { data, error } = await supabase
      .from('centros_custos')
      .update(updateData)
      .eq('id', id)
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error) {
    console.error('Error updating centros_custos:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao atualizar centros_custos' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'deletar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp
    if (!auth.empresaId) {
      return NextResponse.json({ success: false, error: 'Empresa não informada.' }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    const { data: existing } = await supabase
      .from('centros_custos')
      .select('empresa_id')
      .eq('id', id)
      .maybeSingle()

    if (!existing || existing.empresa_id !== auth.empresaId) {
      return NextResponse.json(
        { success: false, error: 'Centro de custo não encontrado.' },
        { status: 404 }
      )
    }

    const { error } = await supabase
      .from('centros_custos')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting centros_custos:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao deletar centros_custos' },
      { status: 500 }
    )
  }
}
