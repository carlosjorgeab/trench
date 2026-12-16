import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 })
    }

    const { data: userData, error: userError } = await supabase
      .from('usuarios')
      .select('id, nome, email, perfil, ativo, empresa_id')
      .eq('id', id)
      .maybeSingle()

    if (userError || !userData) {
      return NextResponse.json({ success: false, data: null })
    }

    // Se o usuário estiver explicitamente inativo
    if (userData.ativo === false) {
      return NextResponse.json({ success: false, data: null, error: 'Usuário inativo' })
    }

    // Usar apenas o empresa_id do usuário cadastrado — nenhum fallback forçado
    const empresaIdFinal = userData.empresa_id

    let empresaNome = null
    let empresaTipo = null
    let empresaAtiva = true

    if (empresaIdFinal) {
      const { data: empresaData } = await supabase
        .from('empresas')
        .select('nome, tipo, tipo_empresa, ativo')
        .eq('id', empresaIdFinal)
        .maybeSingle()

      if (empresaData) {
        empresaNome = empresaData.nome
        empresaTipo = empresaData.tipo_empresa || empresaData.tipo || null
        empresaAtiva = empresaData.ativo !== false
      } else {
        // Empresa vinculada não encontrada na tabela empresas: manter empresa_id mas com dados null
        // Não forçar empresa padrão
      }
    } else {
      empresaAtiva = true
    }

    // Buscar empresas vinculadas ao usuário via usuario_empresas
    let empresasVinculadas: { id: number; nome: string; tipo_empresa: string | null; ativo: boolean }[] = []

    const { data: vinculos } = await supabase
      .from('usuario_empresas')
      .select('empresa_id, empresa_ativa')
      .eq('usuario_id', userData.id)

    if (vinculos && vinculos.length > 0) {
      const empresaIds = vinculos.map((v: any) => v.empresa_id)
      const { data: empresas } = await supabase
        .from('empresas')
        .select('id, nome, tipo_empresa, ativo')
        .in('id', empresaIds)

      if (empresas && empresas.length > 0) {
        empresasVinculadas = empresas.map((e: any) => ({
          id: e.id,
          nome: e.nome,
          tipo_empresa: e.tipo_empresa || e.tipo || null,
          ativo: e.ativo !== false,
        }))
      }
    }

    // SEMPRE incluir a empresa_id do usuário na lista, mesmo sem vínculo em usuario_empresas
    if (empresaIdFinal && !empresasVinculadas.find(e => e.id === empresaIdFinal)) {
      const { data: empresaDireta } = await supabase
        .from('empresas')
        .select('nome, tipo_empresa, ativo')
        .eq('id', empresaIdFinal)
        .maybeSingle()

      if (empresaDireta) {
        empresasVinculadas.push({
          id: empresaIdFinal,
          nome: empresaDireta.nome,
          tipo_empresa: empresaDireta.tipo_empresa || null,
          ativo: empresaDireta.ativo !== false,
        })
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        id: userData.id,
        auth_id: userData.id,
        nome: userData.nome,
        email: userData.email,
        perfil: userData.perfil || 'usuario',
        empresa_id: empresaIdFinal,
        empresa_nome: empresaNome || empresasVinculadas.find(e => e.id === empresaIdFinal)?.nome || null,
        empresa_tipo: empresaTipo || empresasVinculadas.find(e => e.id === empresaIdFinal)?.tipo_empresa || null,
        ativo: userData.ativo !== false,
        empresas: empresasVinculadas.length > 0 ? empresasVinculadas : [],
      }
    })
  } catch {
    return NextResponse.json({ success: false, data: null }, { status: 500 })
  }
}
