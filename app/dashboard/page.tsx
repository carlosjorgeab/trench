'use client'

import { useState, useEffect } from 'react'
import { AppShell } from '../components/AppShell'
import Link from 'next/link'
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Chip,
  Avatar,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  IconButton,
  Tooltip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  LinearProgress,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  useTheme,
  alpha,
  Skeleton,
} from '@mui/material'
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  Settings,
  Plus,
  Bell,
  Search,
  Eye,
  EyeOff,
  Wallet,
  Calendar,
  Filter,
  Download,
  CheckCircle2,
  PieChart,
  BarChart3,
  Clock,
  Layers,
  Globe,
  ChevronRight,
  ArrowRight,
  RefreshCw,
} from 'lucide-react'
import { useThemeConfig } from '../lib/theme-config-context'
import { useAppUser } from '../lib/user-context'
import { usePermission } from '../lib/permission-context'

interface FinancialSummary {
  saldoTotal: number
  receitasMes: number
  despesasMes: number
  lucroLiquido: number
  margemLiquida: number
  contasPagar: number
  contasPagarQtd: number
  contasReceber: number
  contasReceberQtd: number
  inadimplencia: number
}

interface Currency {
  code: string
  name: string
  value: number
  variation: number
  unit?: string
}

interface BankAccount {
  id: string
  name: string
  type: string
  agency: string
  account: string
  balance: number
  limiteCartao?: number | null
  limiteUtilizado?: number | null
  percentualUtilizacao?: number | null
  diaVencimento?: number | null
  limiteConta?: number | null
  taxaJurosConta?: number | null
  dataVencimentoLimite?: string | null
  color: string
  badge: string
}

interface CashFlowItem {
  mes: string
  receitas: number
  despesas: number
}

interface CategoryExpense {
  name: string
  valor: number
  percentual: number
  color: string
}

interface Transaction {
  id: number
  descricao: string
  categoria: string
  conta: string
  data: string
  valor: number
  tipo: 'receita' | 'despesa'
  status: string
}

function FinancialTicker() {
  interface IndicatorItem {
    code: string
    value: string | number
    variation: number
  }

  const [indicators, setIndicators] = useState<IndicatorItem[]>([
    { code: 'SELIC', value: '11.25% a.a.', variation: 0 },
    { code: 'USD/BRL', value: 'R$ 5,74', variation: 0.45 },
    { code: 'EUR/BRL', value: 'R$ 6,08', variation: -0.20 },
    { code: 'GBP/BRL', value: 'R$ 7,29', variation: 0.15 },
    { code: 'BTC', value: 'R$ 560.000', variation: 2.45 },
    { code: 'ETH', value: 'R$ 21.500', variation: 1.85 },
    { code: 'PETR4', value: 'R$ 38,40', variation: 1.25 },
    { code: 'VALE3', value: 'R$ 59,10', variation: -0.85 },
    { code: 'ITUB4', value: 'R$ 34,20', variation: 0.40 },
    { code: 'BBDC4', value: 'R$ 13,80', variation: -0.15 },
    { code: 'WEGE3', value: 'R$ 52,60', variation: 1.80 },
    { code: 'IBOV', value: '127.450', variation: 0.78 },
  ])

  useEffect(() => {
    fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,GBP-BRL,BTC-BRL')
      .then(res => res.json())
      .then(data => {
        if (data) {
          const usd = data.USDBRL
          const eur = data.EURBRL
          const gbp = data.GBPBRL
          const btc = data.BTCBRL

          setIndicators(prev => prev.map(item => {
            if (item.code === 'USD/BRL' && usd) {
              return { ...item, value: `R$ ${parseFloat(usd.bid).toFixed(2)}`, variation: parseFloat(usd.pctChange) }
            }
            if (item.code === 'EUR/BRL' && eur) {
              return { ...item, value: `R$ ${parseFloat(eur.bid).toFixed(2)}`, variation: parseFloat(eur.pctChange) }
            }
            if (item.code === 'GBP/BRL' && gbp) {
              return { ...item, value: `R$ ${parseFloat(gbp.bid).toFixed(2)}`, variation: parseFloat(gbp.pctChange) }
            }
            if (item.code === 'BTC' && btc) {
              return { ...item, value: `R$ ${parseFloat(btc.bid).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`, variation: parseFloat(btc.pctChange) }
            }
            return item
          }))
        }
      })
      .catch(() => {})
  }, [])

  return (
    <Box
      sx={{
        width: '100%',
        overflow: 'hidden',
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
        py: 1.25,
        mb: 2,
        borderRadius: 1,
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          whiteSpace: 'nowrap',
          animation: 'tickerScroll 35s linear infinite',
          '&:hover': { animationPlayState: 'paused' },
        }}
      >
        {[...indicators, ...indicators].map((item, idx) => {
          const isPositive = item.variation >= 0
          return (
            <Box
              key={idx}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                mx: 2.5,
                px: 1.25,
                py: 0.4,
                borderRadius: 1,
                bgcolor: 'action.hover',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="caption" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                {item.code}
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 600, fontFamily: 'monospace' }}>
                {typeof item.value === 'number' ? item.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : (typeof item.value === 'string' ? item.value : String(item.value))}
              </Typography>
              <Chip
                label={`${isPositive ? '+' : ''}${item.variation}%`}
                size="small"
                color={isPositive ? 'success' : 'error'}
                sx={{ height: 18, fontSize: '0.65rem', fontWeight: 700, px: 0.2 }}
              />
            </Box>
          )
        })}
      </Box>
      <style>{`
        @keyframes tickerScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </Box>
  )
}

export default function DashboardPage() {
  const theme = useTheme()
  const { config } = useThemeConfig()
  const { appUser, loadingAppUser } = useAppUser()

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [financialData, setFinancialData] = useState<FinancialSummary>({
    saldoTotal: 0,
    receitasMes: 0,
    despesasMes: 0,
    lucroLiquido: 0,
    margemLiquida: 0,
    contasPagar: 0,
    contasPagarQtd: 0,
    contasReceber: 0,
    contasReceberQtd: 0,
    inadimplencia: 0,
  })
  const [currencies, setCurrencies] = useState<Currency[]>([])
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])
  const [cashFlowHistory, setCashFlowHistory] = useState<CashFlowItem[]>([])
  const [categoryExpenses, setCategoryExpenses] = useState<CategoryExpense[]>([])
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([])
  const [error, setError] = useState<string | null>(null)

  const [hideValues, setHideValues] = useState(false)
  const [selectedPeriod, setSelectedPeriod] = useState('mes')
  const [selectedContaId, setSelectedContaId] = useState('todos')
  const [selectedCentroCustoId, setSelectedCentroCustoId] = useState('todos')
  const [contasOption, setContasOption] = useState<{ id: number; nome: string }[]>([])
  const [centrosCustoOption, setCentrosCustoOption] = useState<{ id: number; nome: string }[]>([])

  const { hasPermission, isSystemAdmin, loadingPermissions } = usePermission()

  const canViewDashboard = hasPermission('dashboard', 'visualizar')
  const canCreateFinanceiro = hasPermission('financeiro', 'criar')
  const canEditFinanceiro = hasPermission('financeiro', 'editar')
  const canDeleteFinanceiro = hasPermission('financeiro', 'excluir')
  const canExportFinanceiro = hasPermission('financeiro', 'exportar')

  useEffect(() => {
    if (appUser?.empresa_id) {
      fetch(`/api/contas?empresa_id=${appUser.empresa_id}`)
        .then((r) => r.json())
        .then((d) => { if (d.success) setContasOption(d.data || []) })
        .catch(() => {})
      fetch(`/api/centros-custos?empresa_id=${appUser.empresa_id}`)
        .then((r) => r.json())
        .then((d) => { if (d.success) setCentrosCustoOption(d.data || []) })
        .catch(() => {})
    }
  }, [appUser?.empresa_id])

  const formatMoney = (value: number) => {
    if (hideValues) return 'R$ ••••••••'
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
  }

  const fetchDashboardData = async () => {
    if (!appUser?.empresa_id && !isSystemAdmin) {
      setError('Empresa não vinculada ao usuário')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      if (!appUser?.id) {
        setError('Usuário não autenticado')
        setLoading(false)
        return
      }
      const params = new URLSearchParams()
      params.set('user_id', appUser.id)
      if (selectedContaId !== 'todos') params.set('conta_id', selectedContaId)
      if (selectedCentroCustoId !== 'todos') params.set('centro_custo_id', selectedCentroCustoId)
      if (selectedPeriod) params.set('periodo', selectedPeriod)

      const response = await fetch(`/api/dashboard?${params.toString()}`)
      const result = await response.json()
      if (result.success && result.data) {
        setFinancialData(result.data.financialSummary)
        setBankAccounts(result.data.bankAccounts)
        setCashFlowHistory(result.data.cashFlowHistory)
        setCategoryExpenses(result.data.categoryExpenses)
        setRecentTransactions(result.data.recentTransactions)
      } else {
        setError(result.error || 'Erro ao carregar dashboard')
      }
    } catch (err) {
      setError('Erro de conexão com o servidor')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleRefresh = () => {
    setRefreshing(true)
    fetchDashboardData()
  }

  useEffect(() => {
    if (!loadingAppUser) {
      fetchDashboardData()
    }
  }, [appUser, loadingAppUser, selectedPeriod, selectedContaId, selectedCentroCustoId])

  const maxCashValue = cashFlowHistory.length > 0
    ? Math.max(...cashFlowHistory.map((c) => Math.max(c.receitas, c.despesas)))
    : 1

  // Loading user session
  if (loadingAppUser) {
    return (
      <AppShell
        title="Painel Financeiro Executivo"
        subtitle="Verificando sessão do usuário..."
        breadcrumbs={[{ label: 'Início' }, { label: 'Dashboard' }]}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Grid container spacing={2.5}>
            {[1, 2, 3, 4].map((i) => (
              <Grid key={i} item xs={12} sm={6} lg={3}>
                <Card elevation={0} sx={{ p: 2.5, borderRadius: `${config.borderRadius}px`, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
                  <Skeleton variant="text" width="60%" height={20} />
                  <Skeleton variant="text" width="40%" height={32} />
                  <Skeleton variant="text" width="80%" height={16} />
                </Card>
              </Grid>
            ))}
          </Grid>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={8}>
              <Card elevation={0} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Skeleton variant="rectangular" height={280} />
              </Card>
            </Grid>
            <Grid item xs={12} lg={4}>
              <Card elevation={0}>
                <Skeleton variant="rectangular" height={280} />
              </Card>
            </Grid>
          </Grid>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={4}>
              <Card elevation={0} sx={{ height: '100%' }}>
                <Skeleton variant="rectangular" height={320} />
              </Card>
            </Grid>
            <Grid item xs={12} lg={8}>
              <Card elevation={0} sx={{ height: '100%' }}>
                <Skeleton variant="rectangular" height={320} />
              </Card>
            </Grid>
          </Grid>
        </Box>
      </AppShell>
    )
  }

  // No user or no empresa linked
  if (!appUser) {
    return (
      <AppShell
        title="Painel Financeiro Executivo"
        subtitle="Sessão não encontrada"
        breadcrumbs={[{ label: 'Início' }, { label: 'Dashboard' }]}
      >
        <Paper elevation={0} sx={{ p: 4, textAlign: 'center', borderRadius: `${config.borderRadius}px`, border: '1px solid', borderColor: 'warning.main', bgcolor: alpha(theme.palette.warning.main, 0.05) }}>
          <Box sx={{ mb: 2 }}>
            <AlertTriangle size={48} color="warning.main" />
          </Box>
          <Typography variant="h6" sx={{ mb: 1, color: 'warning.main' }}>
            Usuário não autenticado
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Faça login para acessar o dashboard financeiro.
          </Typography>
        </Paper>
      </AppShell>
    )
  }

  if (!appUser.empresa_id && !isSystemAdmin) {
    return (
      <AppShell
        title="Painel Financeiro Executivo"
        subtitle="Empresa não vinculada"
        breadcrumbs={[{ label: 'Início' }, { label: 'Dashboard' }]}
      >
        <Paper elevation={0} sx={{ p: 4, textAlign: 'center', borderRadius: `${config.borderRadius}px`, border: '1px solid', borderColor: 'warning.main', bgcolor: alpha(theme.palette.warning.main, 0.05) }}>
          <Box sx={{ mb: 2 }}>
            <AlertTriangle size={48} color="warning.main" />
          </Box>
          <Typography variant="h6" sx={{ mb: 1, color: 'warning.main' }}>
            Nenhuma empresa vinculada ao seu usuário
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Entre em contato com o administrador do sistema para vincular sua conta a uma empresa.
          </Typography>
        </Paper>
      </AppShell>
    )
  }

  if (loading) {
    return (
      <AppShell
        title="Painel Financeiro Executivo"
        subtitle="Carregando dados do banco de dados..."
        breadcrumbs={[{ label: 'Início' }, { label: 'Dashboard' }]}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Grid container spacing={2.5}>
            {[1, 2, 3, 4].map((i) => (
              <Grid key={i} item xs={12} sm={6} lg={3}>
                <Card elevation={0} sx={{ p: 2.5, borderRadius: `${config.borderRadius}px`, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
                  <Skeleton variant="text" width="60%" height={20} />
                  <Skeleton variant="text" width="40%" height={32} />
                  <Skeleton variant="text" width="80%" height={16} />
                </Card>
              </Grid>
            ))}
          </Grid>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={8}>
              <Card elevation={0} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Skeleton variant="rectangular" height={280} />
              </Card>
            </Grid>
            <Grid item xs={12} lg={4}>
              <Card elevation={0}>
                <Skeleton variant="rectangular" height={280} />
              </Card>
            </Grid>
          </Grid>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={4}>
              <Card elevation={0} sx={{ height: '100%' }}>
                <Skeleton variant="rectangular" height={320} />
              </Card>
            </Grid>
            <Grid item xs={12} lg={8}>
              <Card elevation={0} sx={{ height: '100%' }}>
                <Skeleton variant="rectangular" height={320} />
              </Card>
            </Grid>
          </Grid>
        </Box>
      </AppShell>
    )
  }

  if (error) {
    return (
      <AppShell
        title="Painel Financeiro Executivo"
        subtitle="Erro ao carregar dados"
        breadcrumbs={[{ label: 'Início' }, { label: 'Dashboard' }]}
        actions={
          <Button variant="contained" onClick={handleRefresh} startIcon={<RefreshCw size={16} />}>
            Tentar Novamente
          </Button>
        }
      >
        <Paper elevation={0} sx={{ p: 4, textAlign: 'center', borderRadius: `${config.borderRadius}px`, border: '1px solid', borderColor: 'error.main', bgcolor: alpha(theme.palette.error.main, 0.05) }}>
          <Box sx={{ mb: 2 }}>
              <AlertTriangle size={48} color="error.main" />
            </Box>
          <Typography variant="h6" sx={{ mb: 1, color: 'error.main' }}>
            Não foi possível carregar os dados do dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            {error}
          </Typography>
          <Button variant="contained" onClick={handleRefresh} startIcon={<RefreshCw size={16} />}>
            Tentar Novamente
          </Button>
        </Paper>
      </AppShell>
    )
  }

  return (
    <AppShell
      title="Painel Financeiro Executivo"
      subtitle="Visão consolidada de caixa, contas bancárias, conciliação e indicadores econômicos"
      breadcrumbs={[{ label: 'Início' }, { label: 'Dashboard' }]}
      actions={
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Tooltip title={hideValues ? 'Mostrar Valores' : 'Ocultar Valores (Privacidade)'}>
            <IconButton
              size="small"
              onClick={() => setHideValues(!hideValues)}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: `${config.borderRadius}px`,
                p: 1,
              }}
            >
              {hideValues ? <EyeOff size={18} /> : <Eye size={18} />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Atualizar dados">
            <IconButton
              size="small"
              onClick={handleRefresh}
              disabled={refreshing}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: `${config.borderRadius}px`,
                p: 1,
              }}
            >
              <RefreshCw size={18} />
            </IconButton>
          </Tooltip>
        </Box>
      }
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Ticker Rolante de Indicadores Globais */}
        <FinancialTicker />

        {/* Barra Superior de Filtros e Seletores Globais */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: `${config.borderRadius}px`,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 2,
            bgcolor: 'background.paper',
          }}
        >
          {/* Seletor de Período */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Calendar size={18} color={theme.palette.text.secondary} />
              <Box sx={{ display: 'flex', gap: 0.5, bgcolor: alpha(theme.palette.divider, 0.25), p: 0.5, borderRadius: `${config.borderRadius}px` }}>
                {[
                  { key: 'hoje', label: 'Hoje' },
                  { key: '7d', label: '7D' },
                  { key: 'mes', label: 'Este Mês' },
                  { key: 'trimestre', label: 'Trimestre' },
                  { key: 'ano', label: 'Ano 2026' },
                  { key: 'todo', label: 'Todo Período' },
                ].map((p) => (
                  <Chip
                    key={p.key}
                    label={p.label}
                    size="small"
                    clickable
                    color={selectedPeriod === p.key ? 'primary' : 'default'}
                    variant={selectedPeriod === p.key ? 'filled' : 'outlined'}
                    onClick={() => setSelectedPeriod(p.key)}
                    sx={{
                      height: 26,
                      fontSize: '0.75rem',
                      fontWeight: selectedPeriod === p.key ? 700 : 500,
                      border: 'none',
                    }}
                  />
                ))}
              </Box>
            </Box>

            {/* Select Conta */}
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Conta</InputLabel>
              <Select
                value={selectedContaId}
                label="Conta"
                onChange={(e) => setSelectedContaId(e.target.value)}
              >
                <MenuItem value="todos">Todas Contas</MenuItem>
                {contasOption.map((c) => (
                  <MenuItem key={c.id} value={c.id.toString()}>{c.nome}</MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Select Centro de Custo */}
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Centro de Custo</InputLabel>
              <Select
                value={selectedCentroCustoId}
                label="Centro de Custo"
                onChange={(e) => setSelectedCentroCustoId(e.target.value)}
              >
                <MenuItem value="todos">Todos Centros</MenuItem>
                {centrosCustoOption.map((cc) => (
                  <MenuItem key={cc.id} value={cc.id.toString()}>{cc.nome}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', lg: 'block' } }} />

          {/* Taxas Econômicas Rápidas */}
          <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 2 }}>
            {currencies.map((curr) => (
              <Box key={curr.code} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  {curr.code}:
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                  {curr.unit ? `${curr.value}${curr.unit}` : `R$ ${curr.value.toFixed(2)}`}
                </Typography>
                {curr.variation !== 0 && (
                  <Chip
                    label={`${curr.variation > 0 ? '+' : ''}${curr.variation}%`}
                    size="small"
                    color={curr.variation > 0 ? 'success' : 'error'}
                    sx={{ height: 18, fontSize: '0.65rem', px: 0.2 }}
                  />
                )}
              </Box>
            ))}
          </Box>
        </Paper>

        {/* Banner Hero Executivo Elegante */}
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: `${config.borderRadius + 2}px`,
            background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.95)} 0%, ${alpha(theme.palette.secondary.main, 0.9)} 100%)`,
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 3,
            position: 'relative',
            overflow: 'hidden',
            boxShadow: `0 8px 32px ${alpha(theme.palette.primary.main, 0.25)}`,
          }}
        >
          {/* Decoração de fundo sutil */}
          <Box
            sx={{
              position: 'absolute',
              right: -30,
              bottom: -40,
              width: 200,
              height: 200,
              borderRadius: '50%',
              bgcolor: 'rgba(255, 255, 255, 0.08)',
              pointerEvents: 'none',
            }}
          />

          <Box sx={{ zIndex: 1, minWidth: 260 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
              <Typography variant="overline" sx={{ letterSpacing: '0.1em', fontWeight: 600, opacity: 0.85 }}>
                SALDO TOTAL EM CONTA & INVESTIMENTOS
              </Typography>
              <Chip
                label={refreshing ? 'Atualizando...' : 'Atualizado'}
                size="small"
                sx={{
                  bgcolor: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  height: 20,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                }}
              />
            </Box>

            <Typography
              variant="h3"
              sx={{
                fontWeight: 800,
                letterSpacing: '-0.03em',
                lineHeight: 1.1,
                fontVariantNumeric: 'tabular-nums',
                textShadow: '0 2px 4px rgba(0,0,0,0.15)',
              }}
            >
              {formatMoney(financialData.saldoTotal)}
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1.5, flexWrap: 'wrap' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ArrowUpRight size={18} color="#86efac" />
                <Typography variant="body2" sx={{ fontWeight: 600, color: '#86efac' }}>
                  {financialData.lucroLiquido >= 0 ? '+' : ''}{((financialData.lucroLiquido / Math.abs(financialData.saldoTotal || 1)) * 100).toFixed(1)}% vs mês anterior
                </Typography>
              </Box>
              <Typography variant="caption" sx={{ opacity: 0.75 }}>
                &bull;
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.9 }}>
                Margem Operacional Líquida: <strong>{financialData.margemLiquida}%</strong>
              </Typography>
            </Box>
          </Box>

          {/* Botões de Ação Direta no Banner */}
          <Box sx={{ display: 'flex', gap: 1.5, zIndex: 1, flexWrap: 'wrap' }}>
            <Button
              component={Link}
              href="/financeiro"
              variant="contained"
              sx={{
                bgcolor: '#ffffff',
                color: theme.palette.primary.main,
                fontWeight: 700,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.9)' },
                boxShadow: 2,
              }}
              startIcon={<Plus size={16} />}
            >
              Lançamentos
            </Button>
            <Button
              component={Link}
              href="/prestacao"
              variant="outlined"
              sx={{
                borderColor: 'rgba(255,255,255,0.6)',
                color: '#ffffff',
                fontWeight: 600,
                '&:hover': { borderColor: '#ffffff', bgcolor: 'rgba(255,255,255,0.1)' },
              }}
              startIcon={<FileText size={16} />}
            >
              Prestação Contas
            </Button>
            <Button
              component={Link}
              href="/cotacao"
              variant="outlined"
              sx={{
                borderColor: 'rgba(255,255,255,0.6)',
                color: '#ffffff',
                fontWeight: 600,
                '&:hover': { borderColor: '#ffffff', bgcolor: 'rgba(255,255,255,0.1)' },
              }}
              startIcon={<TrendingUp size={16} />}
            >
              Câmbio
            </Button>
          </Box>
        </Paper>

        {/* Grade de 4 Métricas Principais (Cards de Alta Densidade) */}
        <Grid container spacing={2.5}>
          {/* Card 1: Receitas */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: `${config.borderRadius}px`,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                transition: 'all 0.2s',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: 3 },
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  Receitas Realizadas
                </Typography>
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    bgcolor: alpha(theme.palette.success.main, 0.12),
                    color: 'success.main',
                  }}
                >
                  <ArrowUpRight size={20} />
                </Avatar>
              </Box>

              <Typography variant="h5" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', mb: 0.5 }}>
                {formatMoney(financialData.receitasMes)}
              </Typography>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Chip
                  label="+14.8%"
                  size="small"
                  color="success"
                  sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                />
                <Typography variant="caption" color="text.secondary">
                  Meta atingida (108%)
                </Typography>
              </Box>
            </Card>
          </Grid>

          {/* Card 2: Despesas */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: `${config.borderRadius}px`,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                transition: 'all 0.2s',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: 3 },
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  Despesas Operacionais
                </Typography>
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    bgcolor: alpha(theme.palette.error.main, 0.12),
                    color: 'error.main',
                  }}
                >
                  <ArrowDownRight size={20} />
                </Avatar>
              </Box>

              <Typography variant="h5" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', mb: 0.5 }}>
                {formatMoney(financialData.despesasMes)}
              </Typography>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Chip
                  label={financialData.despesasMes > 0 ? "-4.2%" : "0%"}
                  size="small"
                  color="success"
                  sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                />
                <Typography variant="caption" color="text.secondary">
                  Economia de R$ 8.500
                </Typography>
              </Box>
            </Card>
          </Grid>

          {/* Card 3: Contas a Pagar */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: `${config.borderRadius}px`,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                transition: 'all 0.2s',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: 3 },
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  Contas a Pagar
                </Typography>
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    bgcolor: alpha(theme.palette.warning.main, 0.12),
                    color: 'warning.main',
                  }}
                >
                  <AlertTriangle size={20} />
                </Avatar>
              </Box>

              <Typography variant="h5" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', mb: 0.5 }}>
                {formatMoney(financialData.contasPagar)}
              </Typography>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Chip
                  label={`${financialData.contasPagarQtd} títulos`}
                  size="small"
                  color="warning"
                  sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                />
                <Typography variant="caption" color="error.main" sx={{ fontWeight: 600 }}>
                  {financialData.contasPagarQtd > 0 ? `${financialData.contasPagarQtd} pendentes` : 'Todas em dia'}
                </Typography>
              </Box>
            </Card>
          </Grid>

          {/* Card 4: Contas a Receber */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: `${config.borderRadius}px`,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                transition: 'all 0.2s',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: 3 },
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>
                  Contas a Receber
                </Typography>
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    bgcolor: alpha(theme.palette.info.main, 0.12),
                    color: 'info.main',
                  }}
                >
                  <DollarSign size={20} />
                </Avatar>
              </Box>

              <Typography variant="h5" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', mb: 0.5 }}>
                {formatMoney(financialData.contasReceber)}
              </Typography>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Chip
                  label={`${financialData.contasReceberQtd} recebíveis`}
                  size="small"
                  color="info"
                  sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                />
                <Typography variant="caption" color={financialData.inadimplencia > 2 ? 'error.main' : 'success.main'} sx={{ fontWeight: 600 }}>
                  Inadimplência {financialData.inadimplencia}%
                </Typography>
              </Box>
            </Card>
          </Grid>
        </Grid>

        {/* Seção Central: Fluxo de Caixa Mensal (Visual SVG) & Distribuição de Despesas */}
        <Grid container spacing={3}>
          {/* Gráfico Visual de Fluxo de Caixa (2/3 da largura) */}
          <Grid item xs={12} lg={8}>
            <Card elevation={0} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Box
                sx={{
                  p: 2.5,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 1.5,
                }}
              >
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Fluxo de Caixa Operacional (Últimos 6 Meses)
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Comparativo histórico de Entradas vs Saídas com superávit contínuo
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Box sx={{ width: 12, height: 12, borderRadius: 1, bgcolor: theme.palette.primary.main }} />
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      Receitas
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Box sx={{ width: 12, height: 12, borderRadius: 1, bgcolor: theme.palette.error.main }} />
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      Despesas
                    </Typography>
                  </Box>
                </Box>
              </Box>

              <CardContent sx={{ p: 3, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                {/* Visualizador de Barras Proporcionais em SVG / Flex */}
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    height: 220,
                    pt: 2,
                    pb: 1,
                    gap: { xs: 1, sm: 2 },
                  }}
                >
                  {cashFlowHistory.length > 0 ? cashFlowHistory.map((item, index) => {
                    const receitaH = Math.round((item.receitas / maxCashValue) * 180)
                    const despesaH = Math.round((item.despesas / maxCashValue) * 180)

                    return (
                      <Box
                        key={item.mes}
                        sx={{
                          flex: 1,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          height: '100%',
                          justifyContent: 'flex-end',
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.75, width: '100%', justifyContent: 'center' }}>
                          {/* Barra de Receitas */}
                          <Tooltip title={`Receitas: ${formatMoney(item.receitas)}`}>
                            <Box
                              sx={{
                                width: { xs: 14, sm: 22 },
                                height: `${receitaH}px`,
                                borderRadius: '4px 4px 0 0',
                                bgcolor: theme.palette.primary.main,
                                transition: 'all 0.3s ease',
                                cursor: 'pointer',
                                '&:hover': {
                                  bgcolor: theme.palette.primary.dark,
                                  transform: 'scaleY(1.05)',
                                },
                              }}
                            />
                          </Tooltip>

                          {/* Barra de Despesas */}
                          <Tooltip title={`Despesas: ${formatMoney(item.despesas)}`}>
                            <Box
                              sx={{
                                width: { xs: 14, sm: 22 },
                                height: `${despesaH}px`,
                                borderRadius: '4px 4px 0 0',
                                bgcolor: theme.palette.error.main,
                                opacity: 0.85,
                                transition: 'all 0.3s ease',
                                cursor: 'pointer',
                                '&:hover': {
                                  opacity: 1,
                                  transform: 'scaleY(1.05)',
                                },
                              }}
                            />
                          </Tooltip>
                        </Box>

                        <Typography variant="caption" sx={{ mt: 1, fontWeight: 700, color: 'text.secondary' }}>
                          {item.mes}
                        </Typography>
                      </Box>
                    )
                  }) : (
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}>
                      <Typography variant="body2">Sem dados de fluxo de caixa</Typography>
                    </Box>
                  )}
                </Box>

                <Box
                  sx={{
                    pt: 2,
                    borderTop: '1px dashed',
                    borderColor: 'divider',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Saldo Acumulado no Período: <strong>{formatMoney(financialData.lucroLiquido)}</strong>
                  </Typography>
                  <Button component={Link} href="/financeiro" size="small" endIcon={<ChevronRight size={14} />}>
                    Ver Fluxo Detalhado
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Distribuição de Despesas (1/3 da largura) */}
          <Grid item xs={12} lg={4}>
            <Card elevation={0}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
                  Despesas por Centro de Custo
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                  Participação percentual nas despesas correntes
                </Typography>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {categoryExpenses.length > 0 ? categoryExpenses.map((cat) => (
                    <Box key={cat.name}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {cat.name}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {formatMoney(cat.valor)}{' '}
                          <Typography component="span" variant="caption" color="text.secondary">
                            ({cat.percentual}%)
                          </Typography>
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={cat.percentual}
                        sx={{
                          height: 6,
                          borderRadius: 3,
                          bgcolor: alpha(cat.color, 0.15),
                          '& .MuiLinearProgress-bar': {
                            bgcolor: cat.color,
                            borderRadius: 3,
                          },
                        }}
                      />
                    </Box>
                  )) : (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      <Typography variant="body2">Sem dados de despesas por categoria</Typography>
                    </Box>
                  )}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Seção Inferior: Contas Bancárias & Últimos Lançamentos Auditados */}
        <Grid container spacing={3}>
          {/* Contas Bancárias Cadastradas */}
          <Grid item xs={12} lg={4}>
            <Card elevation={0} sx={{ height: '100%' }}>
              <Box
                sx={{
                  p: 2.5,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Contas & Caixas
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Saldos conciliados por instituição financeira
                  </Typography>
                </Box>
                <Button component={Link} href="/cadastros/contas" size="small">
                  Gerenciar
                </Button>
              </Box>

              <CardContent sx={{ p: 2 }}>
                <List disablePadding>
                  {bankAccounts.length > 0 ? bankAccounts.map((banco, index) => (
                    <Box key={banco.id}>
                      <ListItem sx={{ px: 1, py: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                        <Box sx={{ display: 'flex', width: '100%', alignItems: 'center' }}>
                          <ListItemAvatar>
                            <Avatar sx={{ bgcolor: alpha(banco.color, 0.12), color: banco.color, fontWeight: 700 }}>
                              <Wallet size={20} />
                            </Avatar>
                          </ListItemAvatar>
                          <ListItemText
                            primary={
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                                  {banco.name}
                                </Typography>
                                <Chip
                                  label={banco.badge}
                                  size="small"
                                  sx={{ height: 18, fontSize: '0.65rem', fontWeight: 600 }}
                                />
                              </Box>
                            }
                            secondary={
                              banco.type === 'cartao_credito' || banco.type === 'cartao'
                                ? `Limite: ${formatMoney(banco.limiteCartao || 0)}${banco.diaVencimento ? ` • Venc. dia ${String(banco.diaVencimento).padStart(2, '0')}` : ''}`
                                : banco.limiteConta != null && banco.limiteConta > 0
                                  ? `Limite: ${formatMoney(banco.limiteConta)}${banco.taxaJurosConta != null ? ` (${banco.taxaJurosConta}% a.m.)` : ''}${banco.dataVencimentoLimite ? ` • Venc. ${new Date(`${banco.dataVencimentoLimite.split('T')[0]}T12:00:00`).toLocaleDateString('pt-BR')}` : ''}`
                                  : banco.agency || banco.account
                                    ? `Ag: ${banco.agency} • CC: ${banco.account}`
                                    : 'Conta Bancária Ativa'
                            }
                          />
                          <Typography variant="subtitle2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                            {formatMoney(banco.balance)}
                          </Typography>
                        </Box>
                        {(banco.type === 'cartao_credito' || banco.type === 'cartao') && (
                          <Box sx={{ width: '100%', mt: 1 }}>
                            <Tooltip title={`Utilizado: ${formatMoney(banco.limiteUtilizado || 0)} | Limite: ${formatMoney(banco.limiteCartao || 0)} | Disponível: ${formatMoney(banco.balance)}`}>
                              <LinearProgress
                                variant="determinate"
                                value={Math.min(banco.percentualUtilizacao || 0, 100)}
                                sx={{
                                  height: 6,
                                  borderRadius: 3,
                                  bgcolor: alpha(banco.color, 0.15),
                                  '& .MuiLinearProgress-bar': {
                                    bgcolor: (banco.percentualUtilizacao || 0) < 70 ? 'success.main' : (banco.percentualUtilizacao || 0) < 90 ? 'warning.main' : 'error.main',
                                    borderRadius: 3,
                                  },
                                }}
                              />
                            </Tooltip>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, textAlign: 'right' }}>
                              {banco.percentualUtilizacao}% utilizado
                            </Typography>
                          </Box>
                        )}
                      </ListItem>
                      {index < bankAccounts.length - 1 && <Divider />}
                    </Box>
                  )) : (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      <Typography variant="body2">Nenhuma conta bancária cadastrada</Typography>
                    </Box>
                  )}
                </List>
              </CardContent>
            </Card>
          </Grid>

          {/* Últimos Lançamentos Auditados */}
          <Grid item xs={12} lg={8}>
            <Card elevation={0} sx={{ height: '100%' }}>
              <Box
                sx={{
                  p: 2.5,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 1.5,
                }}
              >
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Últimas Transações Financeiras
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Lançamentos recentes sincronizados com o razão contábil
                  </Typography>
                </Box>
                <Button component={Link} href="/financeiro" size="small" endIcon={<ArrowRight size={16} />}>
                  Ver Todos
                </Button>
              </Box>

              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Transação</TableCell>
                      <TableCell>Categoria</TableCell>
                      <TableCell>Conta</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Valor</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentTransactions.length > 0 ? recentTransactions.map((tx) => (
                      <TableRow key={tx.id} hover>
                        <TableCell>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                            {tx.descricao}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {tx.data}
                          </Typography>
                        </TableCell>

                        <TableCell>
                          <Chip
                            label={tx.categoria}
                            size="small"
                            variant="outlined"
                            sx={{ height: 22, fontSize: '0.7rem' }}
                          />
                        </TableCell>

                        <TableCell>
                          <Typography variant="body2" color="text.secondary">
                            {tx.conta}
                          </Typography>
                        </TableCell>

                        <TableCell>
                          <Chip
                            label={tx.status}
                            size="small"
                            color={tx.status === 'Concluído' ? 'success' : tx.status === 'Agendado' ? 'info' : 'warning'}
                            sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600 }}
                          />
                        </TableCell>

                        <TableCell align="right">
                          <Typography
                            variant="subtitle2"
                            sx={{
                              fontWeight: 700,
                              fontVariantNumeric: 'tabular-nums',
                              color: tx.tipo === 'receita' ? 'success.main' : 'text.primary',
                            }}
                          >
                            {tx.tipo === 'receita' ? '+' : '-'}
                            {formatMoney(tx.valor)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )) : (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                          Nenhuma transação recente
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          </Grid>
        </Grid>

      </Box>
    </AppShell>
  )
}