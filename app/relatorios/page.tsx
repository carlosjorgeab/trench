'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Box,
  Paper,
  Typography,
  TextField,
  MenuItem,
  Button,
  Grid,
  Card,
  CardContent,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  LinearProgress,
  Alert,
  IconButton,
  Tooltip,
  Divider,
  Avatar,
} from '@mui/material'
import {
  FileText,
  Receipt,
  TrendingUp,
  PieChart,
  Calculator,
  Printer,
  Download,
  Calendar,
  Filter,
  Image as ImageIcon,
  ChevronRight,
} from 'lucide-react'
import { useSupabase } from '@/lib/supabase-context'
import { getValidAuthHeader } from '@/lib/supabase-auth-helper'
import { usePermission } from '@/lib/permission-context'

const REPORT_TYPES = [
  {
    key: 'contas-a-pagar',
    label: 'Contas a Pagar',
    icon: Receipt,
    color: '#ef4444',
    desc: 'Lista todas as contas a pagar da empresa no período, com vencimento, categoria, centro de custo e status de pagamento.',
  },
  {
    key: 'contas-a-receber',
    label: 'Contas a Receber',
    icon: Receipt,
    color: '#10b981',
    desc: 'Lista todas as contas a receber da empresa no período, com vencimento, categoria, centro de custo e status de recebimento.',
  },
  {
    key: 'fluxo-caixa',
    label: 'Fluxo de Caixa Consolidado',
    icon: TrendingUp,
    color: '#3b82f6',
    desc: 'Exibe o saldo inicial, entradas, saídas e saldo final por período, permitindo acompanhar a movimentação de caixa da empresa.',
  },
  {
    key: 'dre-consolidado',
    label: 'DRE Consolidado',
    icon: PieChart,
    color: '#8b5cf6',
    desc: 'Demonstração do Resultado do Exercício consolidado: receitas, despesas, custos e resultado líquido da empresa.',
  },
  {
    key: 'dre-plano-contas',
    label: 'DRE por Plano de Contas',
    icon: Calculator,
    color: '#06b6d4',
    desc: 'DRE detalhado agrupado por conta contábil do plano de contas, mostrando o detalhamento de cada grupo contábil.',
  },
]

export default function RelatoriosPage() {
  const { supabase } = useSupabase()
  const { hasPermission, loadingPermissions } = usePermission()

  const [contas, setContas] = useState<{ id: number; nome: string }[]>([])
  const [contaSelecionada, setContaSelecionada] = useState<number | null>(null)
  const [dataInicial, setDataInicial] = useState('')
  const [dataFinal, setDataFinal] = useState('')
  const [centroCustoId, setCentroCustoId] = useState('')
  const [tipoRelatorio, setTipoRelatorio] = useState<string>('contas-a-pagar')
  const [dados, setDados] = useState<any>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    carregarContas()
  }, [])

  const carregarContas = async () => {
    try {
      const headers = await getValidAuthHeader(supabase)
      const res = await fetch('/api/contas?empresa_id=1', { headers }) // TODO: usar empresa do usuário logado
      const json = await res.json()
      if (json.success) {
        setContas(json.data)
      }
    } catch (e) {
      console.error('Erro ao carregar contas:', e)
    }
  }

  const gerarRelatorio = async () => {
    setCarregando(true)
    setErro(null)
    try {
      const headers = await getValidAuthHeader(supabase)
      const params = new URLSearchParams({
        tipo: tipoRelatorio,
        data_inicial: dataInicial,
        data_final: dataFinal,
        ...(contaSelecionada ? { conta_id: String(contaSelecionada) } : {}),
        ...(centroCustoId ? { centro_custo_id: centroCustoId } : {}),
      })
      const res = await fetch(`/api/relatorios?${params}`, { headers })
      const json = await res.json()
      if (json.success) {
        setDados(json)
      } else {
        setErro(json.error || 'Erro ao gerar relatório.')
      }
    } catch (e) {
      setErro('Erro inesperado ao gerar relatório.')
    } finally {
      setCarregando(false)
    }
  }

  const tipoInfo = REPORT_TYPES.find(t => t.key === tipoRelatorio) || REPORT_TYPES[0]

  if (!hasPermission('relatorios', 'visualizar')) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Alert severity="error">Você não tem permissão para visualizar o módulo de Relatórios.</Alert>
      </Box>
    )
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto', minHeight: '100vh', background: '#f8fafc' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
        <Link href="/dashboard">
          <Button size="small" startIcon={<FileText size={18} />}>Voltar ao Dashboard</Button>
        </Link>
        <Box sx={{ flex: 1, height: 1, bgcolor: '#e2e8f0' }} />
        <Typography variant="h6" fontWeight="bold" color="primary.main">
          Relatórios Financeiros
        </Typography>
      </Box>

      {/* Cards de seleção de relatório (função de cada relatório) */}
      <Paper sx={{ p: 3, borderRadius: 3, mb: 4, background: '#ffffff', boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)' }}>
        <Typography variant="subtitle2" fontWeight="bold" color="text.secondary" sx={{ mb: 2, textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.75rem' }}>
          Escolha o Relatório
        </Typography>
        <Grid container sx={{ gap: 2 }}>
          {REPORT_TYPES.map((t) => (
            <Grid item key={t.key} xs={12} sm={6} md={4} lg={3}>
              <Card
                sx={{
                  borderRadius: 2.5,
                  height: '100%',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  border: `1px solid ${tipoRelatorio === t.key ? t.color : '#e2e8f0'}`,
                  background: tipoRelatorio === t.key ? `${t.color}0a` : '#ffffff',
                  '&:hover': {
                    borderColor: t.color,
                    boxShadow: `0 4px 6px -1px ${t.color}20`,
                    transform: 'translateY(-2px)',
                  },
                }}
                onClick={() => setTipoRelatorio(t.key)}
              >
                <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      p: 1.5,
                      borderRadius: 2,
                      bgcolor: tipoRelatorio === t.key ? t.color : `${t.color}10`,
                    }}
                  >
                    <Avatar sx={{ bgcolor: tipoRelatorio === t.key ? 'white' : t.color, color: tipoRelatorio === t.key ? t.color : 'white' }}>
                      <t.icon size={20} />
                    </Avatar>
                    <Chip
                      label={t.label.split(' ').length > 2 ? t.label.split(' ').slice(0, 2).join(' ') + '…' : t.label}
                      size="small"
                      color={tipoRelatorio === t.key ? 'default' : 'default'}
                      sx={{
                        color: tipoRelatorio === t.key ? 'white' : 'text.primary',
                        backgroundColor: tipoRelatorio === t.key ? 'white' : `${t.color}15`,
                        fontWeight: 600,
                        fontSize: '0.8rem',
                      }}
                    />
                  </Box>
                  <Typography variant="subtitle1" fontWeight="bold" color="text.primary" sx={{ mb: 0.5 }}>
                    {t.label}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem', lineHeight: 1.4, mb: 1 }}>
                    {t.desc}
                  </Typography>
                  <Box sx={{ mt: 'auto', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ color: tipoRelatorio === t.key ? t.color : 'text.secondary' }}>
                      <ChevronRight size={16} />
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 600 }}>
                      Selecionar
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Paper>

      <Grid container sx={{ gap: 3 }}>
        {/* Filtros */}
        <Grid item xs={12} lg={3} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Paper sx={{ p: 2.5, borderRadius: 2, background: '#ffffff', boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)' }}>
            <Typography variant="subtitle2" fontWeight="bold" color="text.secondary" sx={{ mb: 2, textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.75rem' }}>
              Filtros
            </Typography>

            <TextField
              fullWidth
              label="Conta"
              select
              value={contaSelecionada ? String(contaSelecionada) : ''}
              onChange={(e) => setContaSelecionada(parseInt(e.target.value, 10))}
              margin="dense"
              size="small"
              helperText="Selecione a conta bancária"
            >
              <MenuItem value="">Todas as Contas</MenuItem>
              {contas.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.nome}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              fullWidth
              label="Data Inicial (Vencimento)"
              type="date"
              value={dataInicial}
              onChange={(e) => setDataInicial(e.target.value)}
              InputLabelProps={{ shrink: true }}
              margin="dense"
              size="small"
            />

            <TextField
              fullWidth
              label="Data Final (Vencimento)"
              type="date"
              value={dataFinal}
              onChange={(e) => setDataFinal(e.target.value)}
              InputLabelProps={{ shrink: true }}
              margin="dense"
              size="small"
            />

            <TextField
              fullWidth
              label="Centro de Custo"
              select
              value={centroCustoId}
              onChange={(e) => setCentroCustoId(e.target.value)}
              margin="dense"
              size="small"
              helperText="Opcional"
            >
              <MenuItem value="">Todos os Centros de Custo</MenuItem>
            </TextField>

            <Button
              fullWidth
              variant="contained"
              size="large"
              onClick={gerarRelatorio}
              disabled={carregando}
              sx={{
                mt: 2,
                textTransform: 'uppercase',
                fontWeight: 700,
                fontSize: '0.875rem',
                bgcolor: tipoInfo.color,
                '&:hover': { bgcolor: tipoInfo.color, opacity: 0.9 },
                '&:disabled': { bgcolor: '#cbd5e1' },
              }}
            >
              {carregando ? 'Gerando…' : 'Gerar Relatório'}
            </Button>
          </Paper>
        </Grid>

        {/* Conteúdo dos Relatórios */}
        <Grid item xs={12} lg={9}>
          {erro && (
            <Alert severity="error" sx={{ mb: 3 }}>{erro}</Alert>
          )}

          {carregando && <LinearProgress sx={{ mb: 3 }} />}

          {dados && (
            <Box>
              {/* Cabeçalho do Relatório com logo */}
              <Paper sx={{ p: 3, mb: 3, borderRadius: 2, background: '#ffffff', boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                  <Box>
                    <Typography variant="h6" fontWeight="bold" color="text.primary">
                      {tipoInfo.label}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {dataInicial || dataFinal
                        ? `Período: ${dataInicial || '—'} a ${dataFinal || '—'}`
                        : 'Sem filtro de período'}
                    </Typography>
                  </Box>
                </Box>

                {/* Cards de resumo por tipo de relatório */}
                {tipoRelatorio === 'dre-consolidado' && dados.relatorios?.dre && (
                  <Grid container sx={{ gap: 2, mb: 3 }}>
                    <Grid item xs={12} md={4}>
                      <Card sx={{ background: '#f0fdf4', borderLeft: '4px solid #10b981', borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">Receita Bruta</Typography>
                          <Typography variant="h4" fontWeight="bold" color="#10b981">
                            R$ {Number(dados.relatorios.dre.receita_bruta || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Card sx={{ background: '#fef2f2', borderLeft: '4px solid #ef4444', borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">Despesas Totais</Typography>
                          <Typography variant="h4" fontWeight="bold" color="#ef4444">
                            R$ {Number(dados.relatorios.dre.despesas_totais || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Card sx={{ background: '#eff6ff', borderLeft: '4px solid #3b82f6', borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">Resultado Líquido</Typography>
                          <Typography variant="h4" fontWeight="bold" color="#3b82f6">
                            R$ {Number(dados.relatorios.dre.resultado_liquido || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  </Grid>
                )}

                {tipoRelatorio === 'fluxo-caixa' && dados.relatorios?.fluxo_caixa && (
                  <Grid container sx={{ gap: 2, mb: 3 }}>
                    <Grid item xs={12} md={4}>
                      <Card sx={{ background: '#f0fdf4', borderLeft: '4px solid #10b981', borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">Saldo Inicial</Typography>
                          <Typography variant="h4" fontWeight="bold" color="#10b981">
                            R$ {Number(dados.relatorios.fluxo_caixa.saldo_inicial || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Card sx={{ background: '#fef2f2', borderLeft: '4px solid #ef4444', borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">Total Saídas</Typography>
                          <Typography variant="h4" fontWeight="bold" color="#ef4444">
                            R$ {Number(dados.relatorios.fluxo_caixa.total_saidas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Card sx={{ background: '#eff6ff', borderLeft: '4px solid #3b82f6', borderRadius: 2 }}>
                        <CardContent>
                          <Typography variant="caption" color="text.secondary">Saldo Final</Typography>
                          <Typography variant="h4" fontWeight="bold" color="#3b82f6">
                            R$ {Number(dados.relatorios.fluxo_caixa.saldo_final || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  </Grid>
                )}

                {/* Ações */}
                <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
                  <Button
                    startIcon={<Download size={16} />}
                    size="small"
                    variant="outlined"
                    onClick={() => window.print()}
                    sx={{ color: tipoInfo.color, borderColor: tipoInfo.color }}
                  >
                    Imprimir
                  </Button>
                  <Button
                    startIcon={<Printer size={16} />}
                    size="small"
                    variant="outlined"
                    onClick={() => window.print()}
                  >
                    Exportar PDF
                  </Button>
                </Box>
              </Paper>

              {/* Tabela de lançamentos */}
              <TableContainer component={Paper} sx={{ borderRadius: 2, overflow: 'hidden', background: '#ffffff', boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)' }}>
                <Table sx={{ minWidth: 700 }}>
                  <TableHead>
                    <TableRow sx={{ background: '#f1f5f9', color: '#64748b', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                      {tipoRelatorio === 'contas-a-pagar' || tipoRelatorio === 'contas-a-receber' || tipoRelatorio === 'fluxo-caixa' ? (
                        <>
                          <TableCell>Data Vencimento</TableCell>
                          <TableCell>Descrição</TableCell>
                          <TableCell>Categoria</TableCell>
                          <TableCell>Centro de Custo</TableCell>
                          <TableCell align="right">Valor (R$)</TableCell>
                          <TableCell align="right">Status</TableCell>
                        </>
                      ) : tipoRelatorio === 'dre-plano-contas' ? (
                        <>
                          <TableCell>Código</TableCell>
                          <TableCell>Conta Contábil</TableCell>
                          <TableCell>Tipo</TableCell>
                          <TableCell align="right">Valor (R$)</TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell>Data</TableCell>
                          <TableCell>Descrição</TableCell>
                          <TableCell align="right">Entrada (R$)</TableCell>
                          <TableCell align="right">Saída (R$)</TableCell>
                          <TableCell align="right">Saldo (R$)</TableCell>
                        </>
                      )}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tipoRelatorio === 'contas-a-pagar' || tipoRelatorio === 'contas-a-receber' || tipoRelatorio === 'fluxo-caixa' ? (
                      (dados.lancamentos || []).map((l: any, i: number) => (
                        <TableRow key={i} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                          <TableCell component="th" scope="row">
                            {l.data_vencimento}
                          </TableCell>
                          <TableCell>{l.descricao}</TableCell>
                          <TableCell>{l.categorias?.nome || '—'}</TableCell>
                          <TableCell>{l.centro_custo || '—'}</TableCell>
                          <TableCell align="right">
                            R$ {Number(l.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell align="right">
                            <Chip
                              size="small"
                              label={l.status || 'Pendente'}
                              color={l.status === 'Pago' || l.status === 'Recebido' ? 'success' : 'warning'}
                              sx={{ fontSize: '0.75rem' }}
                            />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : tipoRelatorio === 'dre-plano-contas' ? (
                      (dados.lancamentos || []).map((l: any, i: number) => (
                        <TableRow key={i} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                          <TableCell component="th" scope="row">{l.codigo}</TableCell>
                          <TableCell>{l.descricao}</TableCell>
                          <TableCell>{l.tipo_conta || '—'}</TableCell>
                          <TableCell align="right">
                            R$ {Number(l.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      (dados.lancamentos || []).map((l: any, i: number) => (
                        <TableRow key={i} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                          <TableCell component="th" scope="row">{l.data}</TableCell>
                          <TableCell>{l.descricao}</TableCell>
                          <TableCell align="right">R$ {Number(l.entrada || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                          <TableCell align="right">R$ {Number(l.saida || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                          <TableCell align="right">R$ {Number(l.saldo || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {!dados && !erro && !carregando && (
            <Card sx={{ p: 4, textAlign: 'center', mt: 4, borderRadius: 2, background: '#ffffff', boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                <PieChart size={48} color="text.secondary" />
                <Typography variant="subtitle2" color="text.secondary">
                  Selecione os filtros e clique em "Gerar Relatório"
                </Typography>
              </Box>
            </Card>
          )}
        </Grid>
      </Grid>
    </Box>
  )
}
