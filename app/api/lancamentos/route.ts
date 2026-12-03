import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'
import { addMonthsToDateStr, getFaturaReferencia } from '@/lib/date-utils'
import { autorizarRequisicao, Modulo } from '@/lib/api-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

// Sem limite máximo de parcelas — o usuário pode informar qualquer quantidade (1x a Nx).
// A validação garante apenas que seja um número inteiro >= 1.
const MODULO_LANCAMENTOS: Modulo = 'financeiro'

export async function GET(request: NextRequest) {
  try {
    const auth = await autorizarRequisicao(request, {
      modulo: MODULO_LANCAMENTOS,
      acao: 'visualizar',
    })
    if (!auth.autorizado) return auth.resposta!

    const { searchParams } = new URL(request.url)
    const empresaId = auth.empresaId ?? (searchParams.get('empresa_id') ? parseInt(searchParams.get('empresa_id')!, 10) : null)
    const contaId = searchParams.get('conta_id')
    const faturaReferencia = searchParams.get('fatura_referencia')

    if (!empresaId) {
      return NextResponse.json(
        { success: false, error: 'Empresa não informada.' },
        { status: 400 }
      )
    }

    let query = supabase.from('lancamentos').select('*').eq('empresa_id', empresaId)

    if (contaId) {
      query = query.eq('conta_id', parseInt(contaId))
    }
    if (faturaReferencia) {
      query = query.eq('fatura_referencia', faturaReferencia)
    }

    const { data, error } = await query.order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error fetching lancamentos:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao buscar lançamentos' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const totalParcelas = Math.max(1, parseInt(body.total_parcelas, 10) || 1)
    const diaVencimentoCartao = body.dia_vencimento_cartao ? parseInt(body.dia_vencimento_cartao, 10) : null

    if (totalParcelas < 1) {
      return NextResponse.json(
        { success: false, error: 'Quantidade de parcelas inválida. Informe um número igual ou superior a 1.' },
        { status: 400 }
      )
    }

    const empresaIdDoBody = body.empresa_id ? parseInt(body.empresa_id, 10) : null

    const auth = await autorizarRequisicao(request, {
      modulo: MODULO_LANCAMENTOS,
      acao: 'criar',
      empresaIdOverride: empresaIdDoBody,
    })
    if (!auth.autorizado) return auth.resposta!
    const empresaId = auth.empresaId

    // Remover campos auxiliares que não existem na tabela
    const {
      total_parcelas: _tp,
      parcelado: _p,
      dia_vencimento_cartao: _dvc,
      empresa_id: _emp,
      ...baseFields
    } = body

    if (totalParcelas > 1) {
      const grupoId = crypto.randomUUID()
      const valorTotal = Number(baseFields.valor_principal)
      const valorParcelaBase = Math.floor((valorTotal / totalParcelas) * 100) / 100
      const diferencaCentavos = Math.round((valorTotal - valorParcelaBase * totalParcelas) * 100) / 100

      const rows = Array.from({ length: totalParcelas }, (_, index) => {
        const parcelaNum = index + 1
        const dataVenc = addMonthsToDateStr(baseFields.data_vencimento, index, diaVencimentoCartao)
        const valorPrincipal =
          parcelaNum === 1 ? Number((valorParcelaBase + diferencaCentavos).toFixed(2)) : valorParcelaBase

        return {
          ...baseFields,
          empresa_id: empresaId,
          descricao: `${baseFields.descricao} (${parcelaNum}/${totalParcelas})`,
          valor_principal: valorPrincipal,
          data_vencimento: dataVenc,
          parcela_atual: parcelaNum,
          total_parcelas: totalParcelas,
          grupo_parcelamento_id: grupoId,
          fatura_referencia: baseFields.fatura_referencia || getFaturaReferencia(dataVenc),
        }
      })

      const { data, error } = await supabase.from('lancamentos').insert(rows).select()
      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 })
      }
      return NextResponse.json({ success: true, data: data[0], count: data.length })
    }

    const singlePayload = {
      ...baseFields,
      empresa_id: empresaId,
      parcela_atual: baseFields.parcela_atual || 1,
      total_parcelas: 1,
      fatura_referencia: baseFields.fatura_referencia || getFaturaReferencia(baseFields.data_vencimento),
    }

    const { data, error } = await supabase
      .from('lancamentos')
      .insert([singlePayload])
      .select()

    if (error) {
      console.error('Error creating lancamento:', error)
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error: any) {
    console.error('Error creating lancamento:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao criar lançamento' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      id,
      total_parcelas: _tp,
      parcelado: _p,
      dia_vencimento_cartao: _dvc,
      empresa_id: _emp,
      ...updateData
    } = body

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID do lançamento é obrigatório.' },
        { status: 400 }
      )
    }

    const empresaIdDoBody = body.empresa_id ? parseInt(body.empresa_id, 10) : null

    const auth = await autorizarRequisicao(request, {
      modulo: MODULO_LANCAMENTOS,
      acao: 'editar',
      empresaIdOverride: empresaIdDoBody,
    })
    if (!auth.autorizado) return auth.resposta!
    const empresaId = auth.empresaId

    // Buscar o lançamento existente para detectar grupo de parcelamento e validar pertencimento
    const { data: existing } = await supabase
      .from('lancamentos')
      .select('id, grupo_parcelamento_id, total_parcelas, parcela_atual, empresa_id, valor_principal, data_vencimento, descricao, data_lancamento, tipo, conta_id, categoria_id, forma_pagamento_id, centro_custo_id, cliente_id, observacao, juros, acrecimos')
      .eq('id', id)
      .maybeSingle()

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Lançamento não encontrado.' },
        { status: 404 }
      )
    }

    // Usuário não-admin só pode editar lançamentos de sua empresa
    if (!auth.isSystemAdmin && existing.empresa_id !== empresaId) {
      return NextResponse.json(
        { success: false, error: 'Lançamento não pertence à empresa do usuário.' },
        { status: 403 }
      )
    }

    if (updateData.data_vencimento && !updateData.fatura_referencia) {
      updateData.fatura_referencia = getFaturaReferencia(updateData.data_vencimento)
    }

    const novoTotalParcelas =
      updateData.total_parcelas !== undefined ? Math.max(1, parseInt(updateData.total_parcelas, 10) || 1) : existing.total_parcelas

    if (novoTotalParcelas < 1) {
      return NextResponse.json(
        { success: false, error: 'Quantidade de parcelas inválida. Informe um número igual ou superior a 1.' },
        { status: 400 }
      )
    }

    // Se pertence a um grupo de parcelamento, regenerar todo o grupo com os novos dados
    if (existing.grupo_parcelamento_id) {
      // 1. Deletar todas as parcelas do grupo (incluindo a editada)
      const { error: delErr } = await supabase
        .from('lancamentos')
        .delete()
        .eq('grupo_parcelamento_id', existing.grupo_parcelamento_id)
        .eq('empresa_id', existing.empresa_id)

      if (delErr) throw delErr

      // 2. Se ainda houver mais de 1 parcela, recriar o grupo com os dados atualizados
      if (novoTotalParcelas > 1) {
        const grupoId = crypto.randomUUID()
        const valorTotal = Number(updateData.valor_principal ?? existing.valor_principal)
        const valorParcelaBase = Math.floor((valorTotal / novoTotalParcelas) * 100) / 100
        const diferencaCentavos = Math.round((valorTotal - valorParcelaBase * novoTotalParcelas) * 100) / 100
        const diaVenc = updateData.dia_vencimento_cartao
          ? parseInt(updateData.dia_vencimento_cartao, 10)
          : null

        const dataVencimentoBase = updateData.data_vencimento || existing.data_vencimento

        const rows = Array.from({ length: novoTotalParcelas }, (_, index) => {
          const parcelaNum = index + 1
          const dataVenc = addMonthsToDateStr(dataVencimentoBase, index, diaVenc)
          const valorPrincipal =
            parcelaNum === 1 ? Number((valorParcelaBase + diferencaCentavos).toFixed(2)) : valorParcelaBase

          return {
            empresa_id: existing.empresa_id,
            tipo: updateData.tipo ?? 'debito',
            conta_id: updateData.conta_id ?? null,
            categoria_id: updateData.categoria_id ?? null,
            forma_pagamento_id: updateData.forma_pagamento_id ?? null,
            centro_custo_id: updateData.centro_custo_id ?? null,
            cliente_id: updateData.cliente_id ?? null,
            descricao: `${updateData.descricao ?? existing.descricao} (${parcelaNum}/${novoTotalParcelas})`,
            observacao: updateData.observacao ?? null,
            valor_principal: valorPrincipal,
            juros: Number(updateData.juros ?? 0),
            acrecimos: Number(updateData.acrecimos ?? 0),
            data_lancamento: updateData.data_lancamento || existing.data_lancamento,
            data_vencimento: dataVenc,
            data_pagamento: null,
            status: 'pendente',
            parcela_atual: parcelaNum,
            total_parcelas: novoTotalParcelas,
            grupo_parcelamento_id: grupoId,
            fatura_referencia: updateData.fatura_referencia || getFaturaReferencia(dataVenc),
            anexos: [],
          }
        })

        const { error: insErr } = await supabase.from('lancamentos').insert(rows)
        if (insErr) throw insErr

        return NextResponse.json({ success: true, count: rows.length })
      }

      // Se caiu para 1 parcela, apenas atualizar a linha remanescente (já deletamos o grupo)
      const { data, error } = await supabase
        .from('lancamentos')
        .update(updateData)
        .eq('id', id)
        .select()

      if (error) {
        console.error('Error updating lancamento:', error)
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        )
      }

      return NextResponse.json({ success: true, data: data[0] })
    }

    // Lançamento avulso: atualização simples
    const { data, error } = await supabase
      .from('lancamentos')
      .update(updateData)
      .eq('id', id)
      .select()

    if (error) {
      console.error('Error updating lancamento:', error)
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error: any) {
    console.error('Error updating lancamento:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao atualizar lançamento' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID do lançamento é obrigatório.' },
        { status: 400 }
      )
    }

    const empresaIdDoQuery = searchParams.get('empresa_id') ? parseInt(searchParams.get('empresa_id')!, 10) : null

    const auth = await autorizarRequisicao(request, {
      modulo: MODULO_LANCAMENTOS,
      acao: 'deletar',
      empresaIdOverride: empresaIdDoQuery,
    })
    if (!auth.autorizado) return auth.resposta!
    const empresaId = auth.empresaId

    // Buscar o lançamento para verificar se pertence a um grupo de parcelamento
    const { data: lancamento } = await supabase
      .from('lancamentos')
      .select('id, grupo_parcelamento_id, empresa_id')
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .maybeSingle()

    if (!lancamento) {
      return NextResponse.json(
        { success: false, error: 'Lançamento não encontrado.' },
        { status: 404 }
      )
    }

    // Se pertence a um grupo de parcelamento, deletar todo o grupo
    if (lancamento.grupo_parcelamento_id) {
      const { error } = await supabase
        .from('lancamentos')
        .delete()
        .eq('grupo_parcelamento_id', lancamento.grupo_parcelamento_id)
        .eq('empresa_id', empresaId)

      if (error) {
        console.error('Error deleting lancamento group:', error)
        return NextResponse.json(
          { success: false, error: error.message },
          { status: 400 }
        )
      }

      return NextResponse.json({ success: true, grupo_removido: true })
    }

    // Lançamento avulso: deletar apenas ele
    const { error } = await supabase
      .from('lancamentos')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId)

    if (error) {
      console.error('Error deleting lancamento:', error)
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error deleting lancamento:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao deletar lançamento' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()

    if (body.action === 'pagar_fatura') {
      const empresaIdDoBody = body.empresa_id ? parseInt(body.empresa_id, 10) : null

      const auth = await autorizarRequisicao(request, {
        modulo: MODULO_LANCAMENTOS,
        acao: 'editar',
        empresaIdOverride: empresaIdDoBody,
      })
      if (!auth.autorizado) return auth.resposta!
      const empresaId = auth.empresaId

      const { conta_cartao_id, conta_pagamento_id, data_pagamento, ids, cartao_nome, fatura_label } = body
      if (!empresaId || !conta_cartao_id || !conta_pagamento_id || !data_pagamento || !Array.isArray(ids) || ids.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Dados incompletos para pagamento da fatura.' },
          { status: 400 }
        )
      }

      // Buscar itens da fatura para calcular o total
      const { data: itensFatura, error: fetchErr } = await supabase
        .from('lancamentos')
        .select('id, valor_principal, juros, acrecimos')
        .in('id', ids)
        .eq('empresa_id', empresaId)

      if (fetchErr) throw fetchErr

      const totalFatura = (itensFatura || []).reduce(
        (acc, item) => acc + Number(item.valor_principal || 0) + Number(item.juros || 0) + Number(item.acrecimos || 0),
        0
      )

      // 1. Marcar todos os lançamentos da fatura como pagos
      const { error: updErr } = await supabase
        .from('lancamentos')
        .update({
          status: 'pago',
          data_pagamento,
          conta_pagamento_id: Number(conta_pagamento_id),
        })
        .in('id', ids)
        .eq('empresa_id', empresaId)

      if (updErr) throw updErr

      // 2. Registrar saída consolidada na conta bancária pagadora
      const { error: insErr } = await supabase.from('lancamentos').insert([
        {
          empresa_id: empresaId,
          tipo: 'debito',
          conta_id: Number(conta_pagamento_id),
          descricao: `Pagamento Fatura ${cartao_nome || 'Cartão'} (${fatura_label || ''})`.trim(),
          observacao: `Baixa consolidada de ${ids.length} lançamento(s) da fatura do cartão.`,
          valor_principal: Number(totalFatura.toFixed(2)),
          juros: 0,
          acrecimos: 0,
          data_lancamento: data_pagamento,
          data_vencimento: data_pagamento,
          data_pagamento,
          status: 'pago',
          parcela_atual: 1,
          total_parcelas: 1,
          anexos: [],
        },
      ])

      if (insErr) throw insErr

      return NextResponse.json({ success: true, total_pago: totalFatura, quantidade: ids.length })
    }

    return NextResponse.json({ success: false, error: 'Ação não suportada.' }, { status: 400 })
  } catch (error: any) {
    console.error('Error patching lancamento:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao processar pagamento da fatura' },
      { status: 500 }
    )
  }
}
