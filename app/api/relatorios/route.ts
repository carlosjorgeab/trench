import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { autorizarRequisicao, Modulo, type ResultadoAutorizacao } from '@/lib/api-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

const MODULO_RELATORIOS: Modulo = 'relatorios'

async function autorizar(request: NextRequest, acao: 'visualizar' | 'criar' | 'editar' | 'deletar' | 'exportar'): Promise<ResultadoAutorizacao> {
  return await autorizarRequisicao(request, { modulo: MODULO_RELATORIOS, acao })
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
    const tipo = searchParams.get('tipo') // 'contas-pagar' | 'contas-receber' | 'fluxo-caixa' | 'dre-consolidado' | 'dre-plano-contas'
    const empresaId = searchParams.get('empresa_id') ? parseInt(searchParams.get('empresa_id')!, 10) : null
    const dataInicial = searchParams.get('data_inicial')
    const dataFinal = searchParams.get('data_final')
    const centroCustoId = searchParams.get('centro_custo_id')
    const contaId = searchParams.get('conta_id') ? parseInt(searchParams.get('conta_id')!, 10) : null

    // A empresa é sempre a do usuário logado (não permite filtrar por outra empresa)
    const empresaIdFilter = auth.empresaId

    if (!empresaIdFilter) {
      return NextResponse.json({ success: false, error: 'Empresa não atribuída ao usuário logado.' }, { status: 400 })
    }

    // Buscar lançamentos da empresa no período
    // Nota: plano_contas removido do select pois não há FK entre lancamentos.categoria_id e plano_contas no schema
    let query = supabase
      .from('lancamentos')
      .select(`
        *,
        categorias ( nome, tipo )
      `)
      .eq('empresa_id', empresaIdFilter)

    if (contaId) query = query.eq('conta_id', contaId)
    if (dataInicial) query = query.gte('data_vencimento', dataInicial)
    if (dataFinal) query = query.lte('data_vencimento', dataFinal)
    if (centroCustoId) query = query.eq('centro_custo_id', parseInt(centroCustoId, 10))

    const { data: lancamentos, error } = await query.order('data_vencimento', { ascending: true })

    if (error) throw error

    // Buscar logo da empresa
    let logoUrl = null
    if (empresaIdFilter) {
      const { data: empresa } = await supabase
        .from('empresas')
        .select('logo_url, nome')
        .eq('id', empresaIdFilter)
        .single()
      if (empresa) logoUrl = empresa.logo_url
    }

    // 1) Contas a Pagar
    const contasAPagar = (lancamentos || []).filter(l => l.tipo === 'despesa' || l.tipo === 'pagar')
    // 2) Contas a Receber
    const contasAReceber = (lancamentos || []).filter(l => l.tipo === 'receita' || l.tipo === 'receber')
    // 3) Fluxo de Caixa Consolidado
    const fluxoCaixa = {
      entradas: (lancamentos || []).filter(l => l.tipo === 'receita' || l.tipo === 'receber').reduce((acc, l) => acc + (Number(l.valor) || 0), 0),
      saidas: (lancamentos || []).filter(l => l.tipo === 'despesa' || l.tipo === 'pagar').reduce((acc, l) => acc + (Number(l.valor) || 0), 0),
      lancamentos: lancamentos || []
    }
    // 4) DRE Simplificado (por natureza)
    const receitas = (lancamentos || []).filter(l => l.tipo === 'receita' || l.tipo === 'receber').reduce((acc, l) => acc + (Number(l.valor) || 0), 0)
    const despesas = (lancamentos || []).filter(l => l.tipo === 'despesa' || l.tipo === 'pagar').reduce((acc, l) => acc + (Number(l.valor) || 0), 0)
    const dre = {
      receita_bruta: receitas,
      despesas_totais: despesas,
      resultado_liquido: receitas - despesas
    }
    // 5) DRE por Plano de Contas
    const drePlanoContas = (lancamentos || []).reduce((acc: any[], l) => {
      const pc = (l as any).plano_contas
      if (!pc) return acc
      const existente = acc.find(a => a.codigo === pc.codigo)
      if (existente) {
        existente.valor += Number(l.valor) || 0
      } else {
        acc.push({ codigo: pc.codigo, descricao: pc.descricao, tipo: pc.tipo_conta, valor: Number(l.valor) || 0 })
      }
      return acc
    }, [])

    return NextResponse.json({
      success: true,
      empresa: { id: empresaIdFilter, logo_url: logoUrl },
      periodo: { data_inicial: dataInicial, data_final: dataFinal },
      relatorios: {
        contas_a_pagar: contasAPagar,
        contas_a_receber: contasAReceber,
        fluxo_caixa: fluxoCaixa,
        dre: dre,
        dre_plano_contas: drePlanoContas
      }
    })
  } catch (error) {
    console.error('Error fetching relatorios:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao gerar relatórios' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'exportar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const body = await request.json()
    const { tipo, empresa_id, data_inicial, data_final } = body

    if (!empresa_id) {
      return NextResponse.json({ success: false, error: 'Empresa não informada.' }, { status: 400 })
    }

    // Endpoint genérico para exportação — retorna os dados filtrados para impressão/PDF
    return NextResponse.json({ success: true, message: 'Exportação solicitada.', dados: { tipo, empresa_id, data_inicial, data_final } })
  } catch (error) {
    console.error('Error export relatorio:', error)
    return NextResponse.json(
      { success: false, error: 'Erro ao exportar relatório' },
      { status: 500 }
    )
  }
}
