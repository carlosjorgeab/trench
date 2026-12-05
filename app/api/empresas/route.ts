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
    const { searchParams } = new URL(request.url)
    const empresaId = searchParams.get('empresa_id') ? parseInt(searchParams.get('empresa_id')!, 10) : null
    const grupoId = searchParams.get('grupo_empresarial_id') ? parseInt(searchParams.get('grupo_empresarial_id')!, 10) : null
    const tipo = searchParams.get('tipo') // 'matriz' | 'filial' | etc.

    let query = supabase.from('empresas').select('*')

    if (empresaId) {
      query = query.eq('id', empresaId)
    }
    if (grupoId) {
      query = query.eq('grupo_empresarial_id', grupoId)
    }
    if (tipo) {
      query = query.eq('tipo_empresa', tipo)
    }

    const { data, error } = await query.order('nome', { ascending: true })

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
    const { nome, cnpj, email, imagem, ativo = true, tipo_empresa = 'filial', grupo_empresarial_id } = body

    if (!nome) {
      return NextResponse.json(
        { success: false, error: 'Nome da empresa é obrigatório.' },
        { status: 400 }
      )
    }

    // Apenas admin_sistema pode criar empresas vinculadas a grupo empresarial
    if (grupo_empresarial_id && !auth.isSystemAdmin) {
      return NextResponse.json(
        { success: false, error: 'Apenas o administrador do sistema pode criar empresas vinculadas a um grupo empresarial.' },
        { status: 403 }
      )
    }

    const grupoId = auth.isSystemAdmin ? (grupo_empresarial_id || null) : null

    const { data, error } = await supabase
      .from('empresas')
      .insert([{
        nome,
        cnpj,
        email,
        imagem,
        tipo_empresa,
        grupo_empresarial_id: grupoId,
        ativo,
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error: any) {
    console.error('Error creating empresas:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao criar empresa' },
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
  } catch (error: any) {
    console.error('Error updating empresas:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao atualizar empresa' },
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
  } catch (error: any) {
    console.error('Error deleting empresas:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao deletar empresa' },
      { status: 500 }
    )
  }
}
