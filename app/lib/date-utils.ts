/**
 * Utilitários de data para cálculo de vencimentos e parcelamentos.
 *
 * Compartilhado entre o client (preview de parcelas no financeiro) e o servidor
 * (API de lançamentos) para garantir que datas mostradas no preview sejam
 * idênticas às salvas no banco de dados.
 */

/**
 * Soma meses a uma data no formato YYYY-MM-DD, respeitando um dia alvo
 * (ex.: dia de vencimento do cartão) e o último dia válido do mês.
 *
 * @param dateStr Data base no formato YYYY-MM-DD
 * @param monthsToAdd Quantidade de meses a somar (pode ser negativa)
 * @param targetDay Dia alvo do vencimento (opcional). Se omitido, mantém o dia da data base.
 * @returns Data resultante no formato YYYY-MM-DD
 */
export function addMonthsToDateStr(
  dateStr: string,
  monthsToAdd: number,
  targetDay?: number | null
): string {
  if (!dateStr) return dateStr
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return dateStr

  const targetMonthIndex = (m - 1) + monthsToAdd
  const year = y + Math.floor(targetMonthIndex / 12)
  const month = ((targetMonthIndex % 12) + 12) % 12
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate()
  const day = Math.min(targetDay || d, lastDayOfMonth)
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Calcula a data de vencimento da fatura do cartão com base na data de lançamento,
 * no dia de vencimento e no dia de fechamento da fatura.
 *
 * Regras:
 * - Se há dia de fechamento: lançamentos a partir do dia de fechamento vencem no
 *   ciclo seguinte; se o dia de vencimento for anterior ao dia de fechamento, avança
 *   mais um mês (vencimento já passou neste ciclo).
 * - Sem dia de fechamento: se o dia do lançamento for maior que o dia de vencimento,
 *   avança um mês.
 * - Ajusta para o último dia do mês quando o dia alvo for inválido (ex.: 31/01 -> 28/02).
 *
 * @param dataLancStr Data de lançamento no formato YYYY-MM-DD
 * @param diaVencimento Dia de vencimento do cartão (opcional)
 * @param diaFechamento Dia de fechamento da fatura (opcional)
 * @returns Data de vencimento calculada no formato YYYY-MM-DD
 */
export function calcularVencimentoFatura(
  dataLancStr: string,
  diaVencimento?: number | null,
  diaFechamento?: number | null
): string {
  if (!dataLancStr || !diaVencimento) return dataLancStr
  const [y, m, d] = dataLancStr.split('-').map(Number)
  if (!y || !m || !d) return dataLancStr

  let monthOffset = 0
  if (diaFechamento) {
    if (d >= diaFechamento) monthOffset += 1
    if (diaVencimento < diaFechamento) monthOffset += 1
  } else if (d > diaVencimento) {
    monthOffset += 1
  }

  const targetMonthIdx = (m - 1) + monthOffset
  const year = y + Math.floor(targetMonthIdx / 12)
  const month = ((targetMonthIdx % 12) + 12) % 12
  const lastDay = new Date(year, month + 1, 0).getDate()
  const day = Math.min(diaVencimento, lastDay)
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Extrai a referência da fatura (YYYY-MM) de uma data no formato YYYY-MM-DD.
 */
export function getFaturaReferencia(dateStr: string): string {
  return dateStr ? dateStr.slice(0, 7) : ''
}

/**
 * Calcula a distribuição de valores entre as parcelas.
 *
 * Regras:
 * - Valor base por parcela: Math.floor((valorTotal / totalParcelas) * 100) / 100
 * - Diferença de centavos adicionada à primeira parcela
 * - Primeira parcela recebe: valorBase + diferencaCentavos
 * - Parcelas restantes recebem: valorBase
 *
 * @param valorTotal Valor total a ser parcelado
 * @param totalParcelas Quantidade de parcelas
 * @returns Objeto com valorBase, diferencaCentavos, primeiraParcela e outrasParcelas
 */
export function calcularParcelas(
  valorTotal: number,
  totalParcelas: number
): {
  valorBase: number
  diferencaCentavos: number
  primeiraParcela: number
  outrasParcelas: number
} {
  const valorBase = Math.floor((valorTotal / totalParcelas) * 100) / 100
  const diferencaCentavos = Math.round((valorTotal - valorBase * totalParcelas) * 100) / 100
  const primeiraParcela = Number((valorBase + diferencaCentavos).toFixed(2))
  const outrasParcelas = valorBase
  return { valorBase, diferencaCentavos, primeiraParcela, outrasParcelas }
}
