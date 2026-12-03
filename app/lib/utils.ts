// Utility function for combining class names
export function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ')
}

/**
 * Formata um valor monetário em BRL (Real Brasileiro).
 */
export function formatBRL(val: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0)
}

/**
 * Verifica se o tipo da conta é cartão de crédito.
 */
export function isCartaoTipo(tipo?: string): boolean {
  return tipo === 'cartao_credito' || tipo === 'cartao'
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
export function calcularParcelasValor(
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
