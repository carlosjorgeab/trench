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
    const status = searchParams.get('status')

    let query = supabase
      .from('solicitacoes_empresa')
      .select('*')

    if (status) query = (query as any).eq('status', status)

    const { data: requests, error } = await query.order('created_at', { ascending: false })
    if (error) throw error

    const companyIds = [...new Set((requests || [])
      .map((request) => request.empresa_id)
      .filter((companyId): companyId is number => Number.isInteger(companyId) && companyId > 0))]

    const companyNames = new Map<number, string>()
    if (companyIds.length) {
      const { data: companies } = await supabase
        .from('empresas')
        .select('id, nome')
        .in('id', companyIds)

      for (const company of companies || []) {
        companyNames.set(company.id, company.nome)
      }
    }

    const data = (requests || []).map((request) => ({
      ...request,
      empresas: request.empresa_id
        ? { nome: companyNames.get(request.empresa_id) || null }
        : null,
    }))

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('Erro ao buscar solicitações de empresa:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao buscar solicitações', details: error?.message || String(error) },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { data, error } = await supabase
      .from('solicitacoes_empresa')
      .insert([{ ...body, status: 'pendente' }])
      .select()

    if (error) throw error
    return NextResponse.json({ success: true, data: data[0] })
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao criar solicitação' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, status, observacao_admin, aprovado_por } = body

    if (!id || !['aprovado', 'rejeitado'].includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Informe uma solicitação e um status válido.' },
        { status: 400 }
      )
    }

    if (aprovado_por) {
      const { data: reviewer, error: reviewerError } = await supabase
        .from('usuarios')
        .select('id, perfil, ativo')
        .eq('id', aprovado_por)
        .eq('ativo', true)
        .maybeSingle()

      if (reviewerError) throw reviewerError

      const isAdmin = reviewer?.perfil === 'admin_sistema' || reviewer?.perfil === 'admin' || reviewer?.perfil === 'admin_empresa'
      if (!isAdmin) {
        return NextResponse.json(
          { success: false, error: 'Somente administradores podem aprovar ou rejeitar solicitações.' },
          { status: 403 }
        )
      }
    }

    const { data: existingRequests, error: existingError } = await supabase
      .from('solicitacoes_empresa')
      .select('*')
      .eq('id', id)
      .limit(1)

    if (existingError) throw existingError
    if (!existingRequests?.length) {
      return NextResponse.json(
        { success: false, error: 'Solicitação não encontrada.' },
        { status: 404 }
      )
    }

    const sol = existingRequests[0]

    if (sol.status !== 'pendente') {
      return NextResponse.json({
        success: true,
        alreadyProcessed: true,
        data: sol,
      })
    }

    let empresaId: number | null = null

    if (status === 'aprovado') {
      if (!empresaId && sol.cnpj) {
        const { data: empresaByCnpj } = await supabase
          .from('empresas')
          .select('id')
          .eq('cnpj', sol.cnpj)
          .maybeSingle()
        empresaId = empresaByCnpj?.id || null
      }

      if (!empresaId && sol.email) {
        const { data: empresaByEmail } = await supabase
          .from('empresas')
          .select('id')
          .eq('email', sol.email)
          .maybeSingle()
        empresaId = empresaByEmail?.id || null
      }

      if (!empresaId) {
        const { data: createdCompanies, error: companyError } = await supabase
          .from('empresas')
          .insert([{
            nome: sol.razao_social,
            cnpj: sol.cnpj,
            email: sol.email,
            telefone: sol.telefone,
            tipo: sol.tipo_empresa || 'filial',
            ativo: true,
          }])
          .select('id, nome')

        if (companyError) throw companyError
        empresaId = createdCompanies?.[0]?.id || null
      }

      if (!empresaId) {
        return NextResponse.json(
          { success: false, error: 'Não foi possível identificar ou criar a empresa.' },
          { status: 500 }
        )
      }

      if (sol.user_id) {
        const { error: userUpdateError } = await supabase
          .from('usuarios')
          .update({ empresa_id: empresaId, ativo: true })
          .eq('id', sol.user_id)

        if (userUpdateError) throw userUpdateError

        const { error: linkError } = await supabase
          .from('usuario_empresas')
          .upsert([{
            usuario_id: sol.user_id,
            empresa_id: empresaId,
            principal: true,
            ativo: true,
          }], { onConflict: 'usuario_id,empresa_id' })

        if (linkError && linkError.code !== '42P01' && linkError.code !== 'PGRST205') {
          throw linkError
        }
      }

      const { data: updatedRequests, error: updateError } = await supabase
        .from('solicitacoes_empresa')
        .update({
          status,
          observacao_admin: observacao_admin || 'Solicitação aprovada pelo administrador.',
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()

      if (updateError) throw updateError

      return NextResponse.json({
        success: true,
        empresa_id: empresaId,
        data: updatedRequests?.[0] || sol,
      })
    }

    const { data: updatedRequests, error: updateError } = await supabase
      .from('solicitacoes_empresa')
      .update({
        status,
        observacao_admin: observacao_admin || 'Solicitação rejeitada pelo administrador.',
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()

    if (updateError) throw updateError

    return NextResponse.json({ success: true, data: updatedRequests?.[0] || sol })
  } catch (error: any) {
    console.error('Erro ao processar solicitação de empresa:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao atualizar solicitação' },
      { status: 500 }
    )
  }
}
