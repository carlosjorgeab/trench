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

    // Se usuário comum não tem empresa_id, atribuir Empresa Padrão (ID 1) automaticamente
    let empresaIdFinal = userData.empresa_id
    if (!empresaIdFinal && userData.perfil !== 'admin_sistema' && userData.perfil !== 'admin') {
      empresaIdFinal = 1
      await supabase
        .from('usuarios')
        .update({ empresa_id: 1 })
        .eq('id', userData.id)
    }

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
        empresaTipo = empresaData.tipo_empresa || empresaData.tipo || 'filial'
        empresaAtiva = empresaData.ativo !== false
      } else {
        // Se a empresa específica não existe, usar Empresa ID 1 como fallback
        const { data: empresaPadrao } = await supabase
          .from('empresas')
          .select('id, nome, tipo, tipo_empresa, ativo')
          .eq('id', 1)
          .maybeSingle()

        if (empresaPadrao) {
          empresaIdFinal = 1
          empresaNome = empresaPadrao.nome
          empresaTipo = empresaPadrao.tipo_empresa || empresaPadrao.tipo || 'filial'
          empresaAtiva = true
        } else {
          empresaAtiva = true // Nunca bloquear se houver falha de relacionamento
        }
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

    console.log('[DEBUG AUTH/ME] userData.id:', userData.id, 'vinculos:', vinculos)
    console.log('Length de vinculos:', vinculos?.length)

    if (vinculos && vinculos.length > 0) {
      const empresaIds = vinculos.map((v: any) => v.empresa_id)
      const { data: empresas } = await supabase
        .from('empresas')
        .select('id, nome, tipo_empresa, ativo')
        .in('id', empresaIds)
        console.log('Empresas:', empresas)
    
      if (empresas && empresas.length > 0) {
        empresasVinculadas = empresas.map((e: any) => ({
          id: e.id,
          nome: e.nome,
          tipo_empresa: e.tipo_empresa || e.tipo || null,
          ativo: e.ativo !== false,
        }))

        // Verificar se há uma empresa marcada como 'empresa_ativa = true'
        const vinculoAtivo = vinculos.find((v: any) => v.empresa_ativa === true)
        if (vinculoAtivo) {
          const empresaEncontrada = empresasVinculadas.find(e => e.id === vinculoAtivo.empresa_id)
          if (empresaEncontrada) {
            empresaIdFinal = empresaEncontrada.id
            empresaNome = empresaEncontrada.nome
            empresaTipo = empresaEncontrada.tipo_empresa
          }
        }

        // Se o usuário tem empresas vinculadas mas o empresa_id atual não está entre elas, ajustar para a primeira
        const temVinculoAtual = empresasVinculadas.some(e => e.id === empresaIdFinal)
        if (!temVinculoAtual && empresasVinculadas.length > 0) {
          const empresaAtivaVinculo = empresasVinculadas[0]
          empresaIdFinal = empresaAtivaVinculo.id
          empresaNome = empresaAtivaVinculo.nome
          empresaTipo = empresaAtivaVinculo.tipo_empresa
        }

        // Sincronizar o usuario_id com a empresa ativa no banco
        if (empresaIdFinal && empresaIdFinal !== userData.empresa_id) {
          await supabase
            .from('usuarios')
            .update({ empresa_id: empresaIdFinal })
            .eq('id', userData.id)
        }
      }
    }

    // Se ainda não definiu empresaIdFinal, usar a primeira empresa vinculada ou o empresa_id atual
    if (!empresaIdFinal) {
      empresaIdFinal = empresasVinculadas[0]?.id || userData.empresa_id || null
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
        empresa_nome: empresaNome || 'Empresa Padrão',
        empresa_tipo: empresaTipo || 'filial',
        ativo: userData.ativo !== false,
        empresas: empresasVinculadas.length > 0 ? empresasVinculadas : [{ id: empresaIdFinal || 1, nome: empresaNome || 'Empresa Padrão', tipo_empresa: 'filial', ativo: true }],
      }
    })
  } catch {
    return NextResponse.json({ success: false, data: null }, { status: 500 })
  }
}
