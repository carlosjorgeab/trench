'use client'

import { useState, useEffect, useMemo } from 'react'
import { AppShell } from '../components/AppShell'
import {
  Box, Grid, Card, CardContent, Typography, Button, TextField, Select, MenuItem,
  FormControl, InputLabel, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Paper, Chip, Dialog, DialogTitle, DialogContent, DialogActions,
  IconButton, Alert, AlertTitle, Checkbox, FormControlLabel, Tabs, Tab, LinearProgress,
} from '@mui/material'
import {
  Search, Filter, Plus, Calendar, Copy, Trash2, Edit, CreditCard, CheckCircle2, Landmark, Wallet,
} from 'lucide-react'
import FileUpload from '../components/FileUpload'
import ConfirmDialog from '../components/ConfirmDialog'
import { useAppUser } from '../lib/user-context'
import { useSupabase } from '../lib/supabase-context'
import { getValidAuthHeader } from '../lib/supabase-auth-helper'
import { usePermission } from '../lib/permission-context'
import { useThemeConfig } from '../lib/theme-config-context'
import { formatBRL, isCartaoTipo } from '@/lib/utils'
import {
  addMonthsToDateStr,
  calcularParcelas,
  calcularVencimentoFatura,
  getFaturaReferencia,
} from '@/lib/date-utils'

interface Lancamento {
  id: number
  empresa_id: number
  tipo: string
  conta_id: number | null
  categoria_id: number | null
  forma_pagamento_id: number | null
  centro_custo_id: number | null
  cliente_id: number | null
  descricao: string
  observacao: string
  valor_principal: number
  juros: number
  acrecimos: number
  data_lancamento: string
  data_vencimento: string
  data_pagamento: string | null
  status: string
  parcela_atual?: number
  total_parcelas?: number
  grupo_parcelamento_id?: string | null
  fatura_referencia?: string | null
  conta_pagamento_id?: number | null
  anexos: string[]
  created_at: string
}

interface Option {
  id: number
  nome: string
}

interface ContaOption extends Option {
  tipo?: string
  limite_cartao?: number | null
  dia_vencimento?: number | null
  dia_fechamento?: number | null
  limite_conta?: number | null
  taxa_juros_conta?: number | null
  data_vencimento_limite?: string | null
}

type PeriodOption = 'hoje' | 'semana' | 'mes' | 'ano' | 'todo' | 'ultimos30' | 'ultimos12meses' | 'personalizado'

export default function FinanceiroPage() {
  const { appUser } = useAppUser()
  const { supabase } = useSupabase()

  const getAuthHeaders = async () => {
    return await getValidAuthHeader(supabase)
  }
  const [activeTab, setActiveTab] = useState<'lancamentos' | 'cartoes' | 'bancos'>('lancamentos')
  const [selectedBancoId, setSelectedBancoId] = useState<string>('todos')
  const [filterTipo, setFilterTipo] = useState('todos')
  const [filterCategoria, setFilterCategoria] = useState('todos')
  const [filterCentroCusto, setFilterCentroCusto] = useState('todos')
  const [filterPeriodo, setFilterPeriodo] = useState<PeriodOption>('mes')
  const [filterDataInicio, setFilterDataInicio] = useState('')
  const [filterDataFim, setFilterDataFim] = useState('')
  const [filterDescricao, setFilterDescricao] = useState('')
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([])
  const [loading, setLoading] = useState(false)
  const [openDialog, setOpenDialog] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)

  // Credit card invoice view state
  const [selectedCartaoId, setSelectedCartaoId] = useState<string>('todos')
  const [selectedFaturaMes, setSelectedFaturaMes] = useState<string>(new Date().toISOString().slice(0, 7))
  const [payInvoiceDialog, setPayInvoiceDialog] = useState<{
    open: boolean
    cartaoId: number | null
    cartaoNome: string
    faturaMes: string
    total: number
    ids: number[]
  }>({ open: false, cartaoId: null, cartaoNome: '', faturaMes: '', total: 0, ids: [] })
  const [payContaBancariaId, setPayContaBancariaId] = useState<string>('')
  const [payDataPagamento, setPayDataPagamento] = useState<string>(new Date().toISOString().split('T')[0])
  const [payError, setPayError] = useState<string | null>(null)

  const { hasPermission, isSystemAdmin, loadingPermissions } = usePermission()

  const canCreateLancamento = hasPermission('financeiro', 'criar')
  const canEditLancamento = hasPermission('financeiro', 'editar')
  const canDeleteLancamento = hasPermission('financeiro', 'excluir')
  const canExportLancamento = hasPermission('financeiro', 'exportar')

  const [formData, setFormData] = useState<{
    tipo: string; conta_id: string; categoria_id: string; forma_pagamento_id: string;
    centro_custo_id: string; cliente_id: string; descricao: string; observacao: string;
    valor_principal: string; juros: string; acrecimos: string; total_parcelas: string;
    parcelas_select: string; parcelas_custom: string; data_lancamento: string;
    data_vencimento: string; data_pagamento: string; status: string;
    valorBase: number; diferencaCentavos: number; primeiraParcela: number;
    outrasParcelas: number; datasVencimento: string[]; limiteConfirmado: boolean;
    anexos: string[];
  }>({
    tipo: 'debito',
    conta_id: '',
    categoria_id: '',
    forma_pagamento_id: '',
    centro_custo_id: '',
    cliente_id: '',
    descricao: '',
    observacao: '',
    valor_principal: '',
    juros: '0',
    acrecimos: '0',
    total_parcelas: '1',
    parcelas_select: '1',
    parcelas_custom: '3',
    data_lancamento: new Date().toISOString().split('T')[0],
    data_vencimento: new Date().toISOString().split('T')[0],
    data_pagamento: '',
    status: 'pendente',
    valorBase: 0,
    diferencaCentavos: 0,
    primeiraParcela: 0,
    outrasParcelas: 0,
    datasVencimento: [] as string[],
    limiteConfirmado: false,
    anexos: [] as string[],
  })

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())

  // Delete confirmation state
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; ids: number[] }>({ open: false, ids: [] })

  const openDeleteConfirm = (ids: number[]) => {
    setDeleteConfirm({ open: true, ids })
  }

  const closeDeleteConfirm = () => {
    setDeleteConfirm({ open: false, ids: [] })
  }

  const executeDelete = async () => {
    const { ids } = deleteConfirm
    if (ids.length === 0) return
    try {
      const headers = await getAuthHeaders()
      for (const id of ids) {
        await fetch(`/api/lancamentos?id=${id}&empresa_id=${appUser?.empresa_id}`, { method: 'DELETE', headers })
      }
      setSelectedIds(new Set())
      fetchLancamentos()
    } catch (error) {
      console.error('Error deleting:', error)
    } finally {
      closeDeleteConfirm()
    }
  }

  const toggleSelection = (id: number) => {
    const newSelection = new Set(selectedIds)
    if (newSelection.has(id)) {
      newSelection.delete(id)
    } else {
      newSelection.add(id)
    }
    setSelectedIds(newSelection)
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredLancamentos.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredLancamentos.map(l => l.id)))
    }
  }

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return
    openDeleteConfirm(Array.from(selectedIds))
  }

  const handleBulkDuplicate = async () => {
    if (selectedIds.size === 0) return
    if (!appUser?.empresa_id) return
    try {
      const headers = await getAuthHeaders()
      const toDuplicate = filteredLancamentos.filter(l => selectedIds.has(l.id))
      for (const lanc of toDuplicate) {
        const body = {
          empresa_id: appUser.empresa_id,
          tipo: lanc.tipo,
          conta_id: lanc.conta_id,
          categoria_id: lanc.categoria_id,
          forma_pagamento_id: lanc.forma_pagamento_id,
          centro_custo_id: lanc.centro_custo_id,
          cliente_id: lanc.cliente_id,
          descricao: `${lanc.descricao} (Cópia)`,
          observacao: lanc.observacao,
          valor_principal: lanc.valor_principal,
          juros: lanc.juros,
          acrecimos: lanc.acrecimos,
          data_lancamento: new Date().toISOString().split('T')[0],
          data_vencimento: new Date(lanc.data_vencimento).toISOString().split('T')[0],
          data_pagamento: null,
          status: 'pendente',
          anexos: [],
        }
        await fetch('/api/lancamentos', {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
        })
      }
      setSelectedIds(new Set())
      fetchLancamentos()
    } catch (error) {
      console.error('Error bulk duplicating:', error)
    }
  }

  // Options for selects
  const [empresas, setEmpresas] = useState<Option[]>([])
  const [contas, setContas] = useState<ContaOption[]>([])
  const [categorias, setCategorias] = useState<Option[]>([])
  const [formasPagamento, setFormasPagamento] = useState<Option[]>([])
  const [centrosCusto, setCentrosCusto] = useState<Option[]>([])
  const [clientes, setClientes] = useState<Option[]>([])
  const [fornecedores, setFornecedores] = useState<Option[]>([])

  const cartoesCredito = useMemo(() => contas.filter((c) => isCartaoTipo(c.tipo)), [contas])
  const contasBancarias = useMemo(() => contas.filter((c) => !isCartaoTipo(c.tipo)), [contas])

  const contaById = useMemo(() => {
    const map = new Map<number, ContaOption>()
    contas.forEach((c) => map.set(c.id, c))
    return map
  }, [contas])

  const limiteUtilizadoPorCartao = useMemo(() => {
    const map = new Map<number, number>()
    lancamentos.forEach((l) => {
      if (!l.conta_id) return
      const conta = contaById.get(l.conta_id)
      if (!conta || !isCartaoTipo(conta.tipo)) return
      if (l.status === 'pendente' || l.status === 'vencido') {
        const total = Number(l.valor_principal || 0) + Number(l.juros || 0) + Number(l.acrecimos || 0)
        map.set(l.conta_id, (map.get(l.conta_id) || 0) + total)
      }
    })
    return map
  }, [lancamentos, contaById])

  const saldoPorContaBancaria = useMemo(() => {
    const map = new Map<number, number>()
    lancamentos.forEach((l) => {
      if (!l.conta_id) return
      const conta = contaById.get(l.conta_id)
      if (!conta || isCartaoTipo(conta.tipo)) return
      if (l.status === 'pago') {
        const total = Number(l.valor_principal || 0) + Number(l.juros || 0) + Number(l.acrecimos || 0)
        const delta = l.tipo === 'credito' ? total : -total
        map.set(l.conta_id, (map.get(l.conta_id) || 0) + delta)
      }
    })
    return map
  }, [lancamentos, contaById])

  const selectedFormConta = useMemo(
    () => (formData.conta_id ? contaById.get(parseInt(formData.conta_id, 10)) : undefined),
    [formData.conta_id, contaById]
  )
  const isFormCartao = isCartaoTipo(selectedFormConta?.tipo)

  const periodOptions: { value: PeriodOption; label: string }[] = [
    { value: 'hoje', label: 'Hoje' },
    { value: 'semana', label: 'Semana' },
    { value: 'mes', label: 'Mês' },
    { value: 'ano', label: 'Ano' },
    { value: 'todo', label: 'Todo Período' },
    { value: 'ultimos30', label: '30 Últimos Dias' },
    { value: 'ultimos12meses', label: '12 Últimos Meses' },
    { value: 'personalizado', label: 'Personalizado' },
  ]

  const getPeriodLabel = (period: PeriodOption) => {
    const opt = periodOptions.find(o => o.value === period)
    return opt?.label || period
  }

  const getDateRange = (period: PeriodOption) => {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    switch (period) {
      case 'hoje':
        return { inicio: today.toISOString().split('T')[0], fim: today.toISOString().split('T')[0] }
      case 'semana': {
        const start = new Date(today)
        start.setDate(today.getDate() - today.getDay())
        const end = new Date(start)
        end.setDate(start.getDate() + 6)
        return { inicio: start.toISOString().split('T')[0], fim: end.toISOString().split('T')[0] }
      }
      case 'mes': {
        const start = new Date(today.getFullYear(), today.getMonth(), 1)
        const end = new Date(today.getFullYear(), today.getMonth() + 1, 0)
        return { inicio: start.toISOString().split('T')[0], fim: end.toISOString().split('T')[0] }
      }
      case 'ano': {
        const start = new Date(today.getFullYear(), 0, 1)
        const end = new Date(today.getFullYear(), 11, 31)
        return { inicio: start.toISOString().split('T')[0], fim: end.toISOString().split('T')[0] }
      }
      case 'todo':
        return { inicio: '', fim: '' }
      case 'ultimos30': {
        const start = new Date(today)
        start.setDate(today.getDate() - 30)
        return { inicio: start.toISOString().split('T')[0], fim: today.toISOString().split('T')[0] }
      }
      case 'ultimos12meses': {
        const start = new Date(today.getFullYear(), today.getMonth() - 11, 1)
        const end = new Date(today.getFullYear(), today.getMonth() + 1, 0)
        return { inicio: start.toISOString().split('T')[0], fim: end.toISOString().split('T')[0] }
      }
      case 'personalizado':
        return { inicio: filterDataInicio, fim: filterDataFim }
      default:
        return { inicio: '', fim: '' }
    }
  }

  const { inicio: periodInicio, fim: periodFim } = getDateRange(filterPeriodo)

  const fetchOptions = async () => {
    if (!appUser?.empresa_id) return
    const endpoints = ['empresas', 'contas', 'categorias', 'formas-pagamento', 'centros-custos', 'clientes', 'fornecedores']
    const setters: any[] = [setEmpresas, setContas, setCategorias, setFormasPagamento, setCentrosCusto, setClientes, setFornecedores]

    for (let i = 0; i < endpoints.length; i++) {
      try {
        const res = await fetch(`/api/${endpoints[i]}?empresa_id=${appUser.empresa_id}`)
        const data = await res.json()
        if (data.success) {
          setters[i](data.data || [])
        }
      } catch (error) {
        console.error(`Error fetching ${endpoints[i]}:`, error)
      }
    }
  }

  const fetchLancamentos = async () => {
    if (!appUser?.empresa_id) return
    setLoading(true)
    try {
      const res = await fetch(`/api/lancamentos?empresa_id=${appUser.empresa_id}`)
      const data = await res.json()
      if (data.success) {
        setLancamentos(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching lancamentos:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOptions()
    fetchLancamentos()
  }, [appUser?.empresa_id])

  const handleContaChange = (newContaId: string) => {
    const conta = newContaId ? contaById.get(parseInt(newContaId, 10)) : undefined
    if (conta && isCartaoTipo(conta.tipo)) {
      const vencimentoCalculado = calcularVencimentoFatura(
        formData.data_lancamento,
        conta.dia_vencimento,
        conta.dia_fechamento
      )
      setFormData((prev) => ({
        ...prev,
        conta_id: newContaId,
        tipo: editingId ? prev.tipo : 'debito',
        data_vencimento: vencimentoCalculado || prev.data_vencimento,
      }))
    } else {
      setFormData((prev) => ({ ...prev, conta_id: newContaId }))
    }
  }

  const handleCreate = async () => {
    setSaveError(null)
    if (!appUser?.empresa_id) {
      setSaveError('Usuário não vinculado a nenhuma empresa. Entre em contato com o administrador.')
      return
    }
    try {
      const valorPrincipal = parseFloat(formData.valor_principal)
      if (isNaN(valorPrincipal) || valorPrincipal <= 0) {
        setSaveError('Informe um valor principal válido.')
        return
      }
      if (!formData.data_lancamento) {
        setSaveError('Informe a data de lançamento.')
        return
      }
      if (!formData.data_vencimento) {
        setSaveError('Informe a data de vencimento.')
        return
      }

      // Verificação de limite do cartão de crédito
      if (!editingId && isFormCartao && selectedFormConta?.limite_cartao) {
        const limiteTotal = Number(selectedFormConta.limite_cartao)
        const utilizado = limiteUtilizadoPorCartao.get(selectedFormConta.id) || 0
        const disponivel = Math.max(0, limiteTotal - utilizado)
        const valorTotal = valorPrincipal + (parseFloat(formData.juros) || 0) + (parseFloat(formData.acrecimos) || 0)

        if (limiteTotal > 0 && valorTotal > disponivel && !formData.limiteConfirmado) {
          setSaveError(
            `Valor total de ${formatBRL(valorTotal)} excede o limite disponível do cartão ${formatBRL(disponivel)} de ${formatBRL(limiteTotal)}. Confirme abaixo para prosseguir mesmo assim.`
          )
          return
        }
      }

      const { limiteConfirmado: _, ...restFormData } = formData
      const body = {
        empresa_id: appUser.empresa_id,
        tipo: restFormData.tipo,
        conta_id: restFormData.conta_id ? parseInt(restFormData.conta_id) : null,
        categoria_id: restFormData.categoria_id ? parseInt(restFormData.categoria_id) : null,
        forma_pagamento_id: restFormData.forma_pagamento_id ? parseInt(restFormData.forma_pagamento_id) : null,
        centro_custo_id: restFormData.centro_custo_id ? parseInt(restFormData.centro_custo_id) : null,
        cliente_id: restFormData.cliente_id ? parseInt(restFormData.cliente_id) : null,
        descricao: restFormData.descricao,
        observacao: restFormData.observacao,
        valor_principal: valorPrincipal,
        juros: parseFloat(restFormData.juros) || 0,
        acrecimos: parseFloat(restFormData.acrecimos) || 0,
        total_parcelas: !editingId ? parseInt(restFormData.total_parcelas, 10) || 1 : 1,
        dia_vencimento_cartao: isFormCartao ? selectedFormConta?.dia_vencimento || null : null,
        data_lancamento: restFormData.data_lancamento,
        data_vencimento: restFormData.data_vencimento,
        data_pagamento: restFormData.data_pagamento || null,
        status: restFormData.status,
        anexos: restFormData.anexos || [],
      }

      const method = editingId ? 'PUT' : 'POST'
      const payload = editingId ? { id: editingId, ...body } : body
      const headers = await getAuthHeaders()

      const res = await fetch('/api/lancamentos', {
        method,
        headers,
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (data.success) {
        setOpenDialog(false)
        setEditingId(null)
        resetForm()
        fetchLancamentos()
      } else {
        setSaveError(data.error || 'Erro ao salvar lançamento')
      }
    } catch (error) {
      console.error('Error saving lancamento:', error)
      setSaveError('Erro de conexão ao salvar lançamento')
    }
  }

  const resetForm = () => {
    setFormData({
      tipo: 'debito',
      conta_id: '',
      categoria_id: '',
      forma_pagamento_id: '',
      centro_custo_id: '',
      cliente_id: '',
      descricao: '',
      observacao: '',
      valor_principal: '',
      juros: '0',
      acrecimos: '0',
      total_parcelas: '1',
      parcelas_select: '1',
      parcelas_custom: '3',
      data_lancamento: new Date().toISOString().split('T')[0],
      data_vencimento: new Date().toISOString().split('T')[0],
      data_pagamento: '',
      status: 'pendente',
      valorBase: 0,
      diferencaCentavos: 0,
      primeiraParcela: 0,
      outrasParcelas: 0,
      datasVencimento: [] as string[],
      limiteConfirmado: false,
      anexos: [] as string[],
    })
  }

  const handleEdit = (lanc: Lancamento) => {
    setEditingId(lanc.id)
    setFormData({
      tipo: lanc.tipo,
      conta_id: lanc.conta_id?.toString() || '',
      categoria_id: lanc.categoria_id?.toString() || '',
      forma_pagamento_id: lanc.forma_pagamento_id?.toString() || '',
      centro_custo_id: lanc.centro_custo_id?.toString() || '',
      cliente_id: lanc.cliente_id?.toString() || '',
      descricao: lanc.descricao,
      observacao: lanc.observacao || '',
      valor_principal: lanc.valor_principal?.toString() || '',
      juros: lanc.juros?.toString() || '0',
      acrecimos: lanc.acrecimos?.toString() || '0',
      total_parcelas: lanc.total_parcelas?.toString() || '1',
      parcelas_select: lanc.total_parcelas?.toString() || '1',
      parcelas_custom: lanc.total_parcelas?.toString() || '1',
      data_lancamento: lanc.data_lancamento?.split('T')[0] || '',
      data_vencimento: lanc.data_vencimento?.split('T')[0] || '',
      data_pagamento: lanc.data_pagamento?.split('T')[0] || '',
      status: lanc.status,
      valorBase: 0,
      diferencaCentavos: 0,
      primeiraParcela: 0,
      outrasParcelas: 0,
      datasVencimento: [] as string[],
      limiteConfirmado: false,
      anexos: lanc.anexos || [],
    })

    // Calculate preview for existing parcelado launch
    const numParcelas = parseInt(lanc.total_parcelas?.toString() || '1', 10)
    if (numParcelas > 1 && lanc.valor_principal) {
      const valorTotal = Number(lanc.valor_principal) + Number(lanc.juros || 0) + Number(lanc.acrecimos || 0)
      const { valorBase, diferencaCentavos, primeiraParcela, outrasParcelas } = calcularParcelas(valorTotal, numParcelas)
      const dataBase = lanc.data_vencimento?.split('T')[0] || lanc.data_lancamento?.split('T')[0] || new Date().toISOString().split('T')[0]
      let datasVencimento: string[] = []
      for (let i = 0; i < numParcelas; i++) {
        datasVencimento.push(addMonthsToDateStr(dataBase, i))
      }
      setFormData((prev) => ({
        ...prev,
        valorBase,
        diferencaCentavos,
        primeiraParcela,
        outrasParcelas,
        datasVencimento,
      }))
    }
    setSaveError(null)
    setOpenDialog(true)
  }

  const totalReceitas = lancamentos
    .filter(l => l.tipo === 'credito')
    .reduce((sum, l) => sum + (l.valor_principal || 0), 0)
  const totalDespesas = lancamentos
    .filter(l => l.tipo === 'debito')
    .reduce((sum, l) => sum + (l.valor_principal || 0), 0)
  const saldo = totalReceitas - totalDespesas

  const stats = [
    { label: 'Total Lançamentos', value: lancamentos.length.toString(), color: 'primary' },
    { label: 'A Receber', value: formatBRL(totalReceitas), color: 'success' },
    { label: 'A Pagar', value: formatBRL(totalDespesas), color: 'error' },
    { label: 'Saldo', value: formatBRL(saldo), color: 'info' },
  ]

  const filteredLancamentos = useMemo(() => {
    return lancamentos.filter((l) => {
      if (filterTipo !== 'todos' && l.tipo !== filterTipo) return false
      if (filterCategoria !== 'todos' && l.categoria_id?.toString() !== filterCategoria) return false
      if (filterCentroCusto !== 'todos' && l.centro_custo_id?.toString() !== filterCentroCusto) return false

      if (filterDescricao && !l.descricao?.toLowerCase().includes(filterDescricao.toLowerCase())) return false

      if (periodInicio && periodFim) {
        const dataLanc = l.data_lancamento?.split('T')[0]
        if (dataLanc && (dataLanc < periodInicio || dataLanc > periodFim)) return false
      }

      return true
    })
  }, [lancamentos, filterTipo, filterCategoria, filterCentroCusto, filterDescricao, periodInicio, periodFim])

  // Credit card invoice items
  const faturaLancamentos = useMemo(() => {
    return lancamentos.filter((l) => {
      if (!l.conta_id) return false
      const conta = contaById.get(l.conta_id)
      if (!conta || !isCartaoTipo(conta.tipo)) return false
      if (selectedCartaoId !== 'todos' && l.conta_id.toString() !== selectedCartaoId) return false
      const fatRef = l.fatura_referencia || l.data_vencimento?.slice(0, 7)
      if (selectedFaturaMes && fatRef !== selectedFaturaMes) return false
      return true
    })
  }, [lancamentos, contaById, selectedCartaoId, selectedFaturaMes])

  const faturaResumo = useMemo(() => {
    let total = 0
    let pendente = 0
    const pendenteIds: number[] = []
    faturaLancamentos.forEach((l) => {
      const val = Number(l.valor_principal || 0) + Number(l.juros || 0) + Number(l.acrecimos || 0)
      total += val
      if (l.status === 'pendente' || l.status === 'vencido') {
        pendente += val
        pendenteIds.push(l.id)
      }
    })
    return { total, pendente, pendenteIds }
  }, [faturaLancamentos])

  const handleOpenPayInvoice = () => {
    const cartao = selectedCartaoId !== 'todos' ? contaById.get(parseInt(selectedCartaoId, 10)) : undefined
    setPayError(null)
    setPayContaBancariaId(contasBancarias[0]?.id?.toString() || '')
    setPayDataPagamento(new Date().toISOString().split('T')[0])
    setPayInvoiceDialog({
      open: true,
      cartaoId: cartao?.id || (faturaLancamentos[0]?.conta_id ?? null),
      cartaoNome: cartao?.nome || 'Cartão de Crédito',
      faturaMes: selectedFaturaMes,
      total: faturaResumo.pendente,
      ids: faturaResumo.pendenteIds,
    })
  }

  const handleConfirmPayInvoice = async () => {
    setPayError(null)
    if (!appUser?.empresa_id || !payInvoiceDialog.cartaoId || !payContaBancariaId) {
      setPayError('Selecione a conta bancária de origem do pagamento.')
      return
    }
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/lancamentos', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          action: 'pagar_fatura',
          empresa_id: appUser.empresa_id,
          conta_cartao_id: payInvoiceDialog.cartaoId,
          conta_pagamento_id: parseInt(payContaBancariaId, 10),
          data_pagamento: payDataPagamento,
          ids: payInvoiceDialog.ids,
          cartao_nome: payInvoiceDialog.cartaoNome,
          fatura_label: payInvoiceDialog.faturaMes,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setPayInvoiceDialog({ open: false, cartaoId: null, cartaoNome: '', faturaMes: '', total: 0, ids: [] })
        fetchLancamentos()
      } else {
        setPayError(data.error || 'Erro ao pagar fatura.')
      }
    } catch {
      setPayError('Erro de conexão ao processar pagamento da fatura.')
    }
  }

  return (
    <AppShell
      title="Sistema Financeiro"
      subtitle="Controle de lançamentos, receitas, despesas, cartões de crédito e conciliação"
      breadcrumbs={[{ label: 'Início', href: '/dashboard' }, { label: 'Financeiro' }]}
      actions={
        <Button
          variant="contained"
          size="small"
          startIcon={<Plus size={16} />}
          onClick={() => {
            setEditingId(null)
            resetForm()
            setSaveError(null)
            setOpenDialog(true)
          }}
        >
          Novo Lançamento
        </Button>
      }
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Grid container spacing={2}>
          {stats.map((stat) => (
            <Grid item xs={12} sm={6} md={3} key={stat.label}>
              <Card>
                <CardContent>
                  <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 500 }}>
                    {stat.label}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 500, mt: 1, color: stat.color + '.main' }}>
                    {stat.value}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* Abas: Todos Lançamentos vs Cartões de Crédito & Faturas */}
        <Paper elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
          <Tabs
            value={activeTab}
            onChange={(_, val) => setActiveTab(val)}
            sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 600 } }}
          >
            <Tab label="Lançamentos Financeiros" value="lancamentos" />
            <Tab
              icon={<CreditCard size={16} />}
              iconPosition="start"
              label={`Cartões de Crédito & Faturas (${cartoesCredito.length})`}
              value="cartoes"
            />
            <Tab
              icon={<Wallet size={16} />}
              iconPosition="start"
              label={`Contas Bancárias (${contasBancarias.length})`}
              value="bancos"
            />
          </Tabs>
        </Paper>

        {activeTab === 'cartoes' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Cards de Limite por Cartão */}
            <Grid container spacing={2}>
              {cartoesCredito.length === 0 ? (
                <Grid item xs={12}>
                  <Alert severity="info">
                    Nenhum cartão de crédito cadastrado. Acesse <strong>Cadastros &gt; Contas</strong> e crie uma conta do tipo <strong>Cartão de Crédito</strong> informando o limite e o dia de vencimento.
                  </Alert>
                </Grid>
              ) : (
                cartoesCredito.map((cartao) => {
                  const limiteTotal = Number(cartao.limite_cartao || 0)
                  const utilizado = limiteUtilizadoPorCartao.get(cartao.id) || 0
                  const disponivel = Math.max(0, limiteTotal - utilizado)
                  const pct = limiteTotal > 0 ? Math.min(100, (utilizado / limiteTotal) * 100) : 0
                  const barColor = pct >= 90 ? 'error' : pct >= 70 ? 'warning' : 'primary'

                  return (
                    <Grid item xs={12} sm={6} md={4} key={cartao.id}>
                      <Card
                        elevation={0}
                        sx={{
                          border: '1px solid',
                          borderColor: selectedCartaoId === cartao.id.toString() ? 'primary.main' : 'divider',
                          cursor: 'pointer',
                        }}
                        onClick={() => setSelectedCartaoId(cartao.id.toString())}
                      >
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <CreditCard size={18} />
                              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                {cartao.nome}
                              </Typography>
                            </Box>
                            {cartao.dia_vencimento && (
                              <Chip label={`Venc. dia ${String(cartao.dia_vencimento).padStart(2, '0')}`} size="small" variant="outlined" />
                            )}
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                            <Typography variant="caption" color="text.secondary">
                              Utilizado: <strong>{formatBRL(utilizado)}</strong>
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Limite: <strong>{formatBRL(limiteTotal)}</strong>
                            </Typography>
                          </Box>
                          <LinearProgress variant="determinate" value={pct} color={barColor} sx={{ height: 8, borderRadius: 4, mb: 1 }} />
                          <Typography variant="caption" color="success.main" sx={{ fontWeight: 600 }}>
                            Disponível: {formatBRL(disponivel)}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>
                  )
                })
              )}
            </Grid>

            {/* Filtro de Fatura & Baixa Consolidada */}
            {cartoesCredito.length > 0 && (
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                      <FormControl size="small" sx={{ minWidth: 220 }}>
                        <InputLabel>Cartão</InputLabel>
                        <Select
                          value={selectedCartaoId}
                          label="Cartão"
                          onChange={(e) => setSelectedCartaoId(e.target.value)}
                        >
                          <MenuItem value="todos">Todos os Cartões</MenuItem>
                          {cartoesCredito.map((c) => (
                            <MenuItem key={c.id} value={c.id.toString()}>{c.nome}</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                      <TextField
                        size="small"
                        label="Mês da Fatura"
                        type="month"
                        value={selectedFaturaMes}
                        onChange={(e) => setSelectedFaturaMes(e.target.value)}
                        InputLabelProps={{ shrink: true }}
                      />
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          Total da Fatura ({selectedFaturaMes})
                        </Typography>
                        <Typography variant="h6" sx={{ fontWeight: 700, color: faturaResumo.pendente > 0 ? 'error.main' : 'success.main' }}>
                          {formatBRL(faturaResumo.total)}
                        </Typography>
                      </Box>
                      {faturaResumo.pendenteIds.length > 0 && selectedCartaoId !== 'todos' && (
                        <Button
                          variant="contained"
                          color="success"
                          size="small"
                          startIcon={<CheckCircle2 size={16} />}
                          onClick={handleOpenPayInvoice}
                        >
                          Pagar Fatura ({formatBRL(faturaResumo.pendente)})
                        </Button>
                      )}
                    </Box>
                  </Box>

                  <TableContainer component={Paper} elevation={0} sx={{ overflowX: 'auto', width: '100%' }}>
                    <Table sx={{ minWidth: 720 }}>
                      <TableHead>
                        <TableRow>
                          <TableCell>Data Compra</TableCell>
                          <TableCell>Cartão</TableCell>
                          <TableCell>Descrição</TableCell>
                          <TableCell>Parcela</TableCell>
                          <TableCell>Vencimento</TableCell>
                          <TableCell>Valor</TableCell>
                          <TableCell>Status</TableCell>
                          <TableCell align="right">Ações</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {faturaLancamentos.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                              <Typography color="text.secondary">
                                Nenhum lançamento de cartão encontrado para esta fatura.
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ) : (
                          faturaLancamentos.map((lanc) => {
                            const total = (lanc.valor_principal || 0) + (lanc.juros || 0) + (lanc.acrecimos || 0)
                            const cartaoNome = lanc.conta_id ? contaById.get(lanc.conta_id)?.nome || '-' : '-'
                            return (
                              <TableRow key={lanc.id}>
                                <TableCell>{new Date(lanc.data_lancamento).toLocaleDateString('pt-BR')}</TableCell>
                                <TableCell>{cartaoNome}</TableCell>
                                <TableCell>{lanc.descricao}</TableCell>
                                <TableCell>
                                  <Chip
                                    label={`${lanc.parcela_atual || 1}/${lanc.total_parcelas || 1}`}
                                    size="small"
                                    variant="outlined"
                                  />
                                </TableCell>
                                <TableCell>{new Date(lanc.data_vencimento).toLocaleDateString('pt-BR')}</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>{formatBRL(total)}</TableCell>
                                <TableCell>
                                  <Chip
                                    label={lanc.status}
                                    size="small"
                                    color={lanc.status === 'pago' ? 'success' : lanc.status === 'vencido' ? 'error' : 'warning'}
                                  />
                                </TableCell>
                                <TableCell align="right">
                                  <IconButton size="small" onClick={() => handleEdit(lanc)} aria-label="Editar">
                                    <Edit size={16} />
                                  </IconButton>
                                </TableCell>
                              </TableRow>
                            )
                          })
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            )}
          </Box>
        )}

        {activeTab === 'bancos' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 500 }}>
                  Contas Bancárias & Caixas
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Saldos e limites das contas bancárias cadastradas
                </Typography>
              </CardContent>
            </Card>

            {contasBancarias.length === 0 ? (
              <Alert severity="info">
                Nenhuma conta bancária cadastrada. Acesse <strong>Cadastros &gt; Contas</strong> para criar uma.
              </Alert>
            ) : (
              <Grid container spacing={2}>
                {contasBancarias.map((conta) => {
                  const saldo = saldoPorContaBancaria.get(conta.id) || 0
                  return (
                    <Grid item xs={12} sm={6} md={4} key={conta.id}>
                      <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Wallet size={18} />
                              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                {conta.nome}
                              </Typography>
                            </Box>
                            <Chip label="Bancária" size="small" variant="outlined" />
                          </Box>
                          <Typography variant="h5" sx={{ fontWeight: 700, mt: 1 }}>
                            {formatBRL(saldo)}
                          </Typography>
                          {conta.limite_conta != null && conta.limite_conta > 0 && (
                            <Box sx={{ mt: 1 }}>
                              <Typography variant="caption" color="text.secondary">
                                Limite: {formatBRL(Number(conta.limite_conta))}
                                {conta.taxa_juros_conta != null ? ` • ${conta.taxa_juros_conta}% a.m.` : ''}
                              </Typography>
                            </Box>
                          )}
                          {conta.data_vencimento_limite && (
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                              Vencimento do limite: {new Date(conta.data_vencimento_limite).toLocaleDateString('pt-BR')}
                            </Typography>
                          )}
                        </CardContent>
                      </Card>
                    </Grid>
                  )
                })}
              </Grid>
            )}
          </Box>
        )}

        {activeTab === 'lancamentos' && (
          <>
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 500 }}>
                  Filtros
                </Typography>

                <Grid container spacing={2} alignItems="center" sx={{ mb: 2 }}>
                  <Grid item xs={12} sm={12} md={8}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Descrição"
                      placeholder="Buscar por descrição..."
                      value={filterDescricao}
                      onChange={(e) => setFilterDescricao(e.target.value)}
                      InputProps={{
                        startAdornment: <Search size={18} style={{ marginRight: 8, color: '#999' }} />,
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6} md={4} sx={{ display: 'flex', alignItems: 'center', minWidth: 0, justifyContent: 'flex-end' }}>
                    <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      Período: <strong>{getPeriodLabel(filterPeriodo)}</strong>
                      {filterPeriodo === 'personalizado' && periodInicio && periodFim && (
                        <> ({periodInicio} a {periodFim})</>
                      )}
                      {filterPeriodo !== 'personalizado' && filterPeriodo !== 'todo' && periodInicio && periodFim && (
                        <> ({periodInicio} a {periodFim})</>
                      )}
                    </Typography>
                  </Grid>
                </Grid>

                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} sm={6} md={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Tipo</InputLabel>
                      <Select
                        value={filterTipo}
                        label="Tipo"
                        onChange={(e) => setFilterTipo(e.target.value)}
                      >
                        <MenuItem value="todos">Todos</MenuItem>
                        <MenuItem value="debito">Débito</MenuItem>
                        <MenuItem value="credito">Crédito</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Categoria</InputLabel>
                      <Select
                        value={filterCategoria}
                        label="Categoria"
                        onChange={(e) => setFilterCategoria(e.target.value)}
                      >
                        <MenuItem value="todos">Todas</MenuItem>
                        {categorias.map((c) => (
                          <MenuItem key={c.id} value={c.id.toString()}>{c.nome}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Centro de Custo</InputLabel>
                      <Select
                        value={filterCentroCusto}
                        label="Centro de Custo"
                        onChange={(e) => setFilterCentroCusto(e.target.value)}
                      >
                        <MenuItem value="todos">Todos</MenuItem>
                        {centrosCusto.map((c) => (
                          <MenuItem key={c.id} value={c.id.toString()}>{c.nome}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Período</InputLabel>
                      <Select
                        value={filterPeriodo}
                        label="Período"
                        onChange={(e) => setFilterPeriodo(e.target.value as PeriodOption)}
                      >
                        {periodOptions.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>

                  {filterPeriodo === 'personalizado' && (
                    <>
                      <Grid item xs={12} sm={6} md={3}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Data Inicial"
                          type="date"
                          value={filterDataInicio}
                          onChange={(e) => setFilterDataInicio(e.target.value)}
                          InputLabelProps={{ shrink: true }}
                          InputProps={{
                            startAdornment: <Calendar size={18} style={{ marginRight: 8, color: '#999' }} />,
                          }}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6} md={3}>
                        <TextField
                          fullWidth
                          size="small"
                          label="Data Final"
                          type="date"
                          value={filterDataFim}
                          onChange={(e) => setFilterDataFim(e.target.value)}
                          InputLabelProps={{ shrink: true }}
                          InputProps={{
                            startAdornment: <Calendar size={18} style={{ marginRight: 8, color: '#999' }} />,
                          }}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6} md={2}>
                        <Button
                          variant="contained"
                          fullWidth
                          startIcon={<Filter size={16} />}
                          onClick={fetchLancamentos}
                          sx={{ mt: 1.5 }}
                        >
                          Filtrar
                        </Button>
                      </Grid>
                    </>
                  )}
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                {selectedIds.size > 0 && (
                  <Box sx={{ mb: 2, p: 2, bgcolor: 'action.hover', borderRadius: 1, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    <Typography variant="body2" color="text.primary" sx={{ fontWeight: 500 }}>
                      {selectedIds.size} lançamento(s) selecionado(s)
                    </Typography>
                    <Button variant="outlined" size="small" startIcon={<Copy size={16} />} onClick={handleBulkDuplicate}>
                      Duplicar
                    </Button>
                    <Button variant="outlined" size="small" color="error" startIcon={<Trash2 size={16} />} onClick={handleBulkDelete}>
                      Deletar
                    </Button>
                    <Button variant="text" size="small" onClick={() => setSelectedIds(new Set())}>
                      Limpar seleção
                    </Button>
                  </Box>
                )}

                <Typography variant="h6" sx={{ mb: 2, fontWeight: 500 }}>
                  Lançamentos
                </Typography>
                <TableContainer component={Paper} elevation={0} sx={{ overflowX: 'auto', width: '100%' }}>
                  <Table sx={{ minWidth: 940 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell style={{ width: 48 }}>
                          <Checkbox
                            checked={selectedIds.size === filteredLancamentos.length && filteredLancamentos.length > 0}
                            indeterminate={selectedIds.size > 0 && selectedIds.size < filteredLancamentos.length}
                            onChange={toggleSelectAll}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>Data</TableCell>
                        <TableCell>Tipo</TableCell>
                        <TableCell>Conta</TableCell>
                        <TableCell>Descrição</TableCell>
                        <TableCell>Valor Principal</TableCell>
                        <TableCell>Juros</TableCell>
                        <TableCell>Acréscimos</TableCell>
                        <TableCell>Total</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Ações</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredLancamentos.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={11} align="center" sx={{ py: 4 }}>
                            <Typography color="text.secondary">
                              {loading ? 'Carregando...' : 'Nenhum lançamento encontrado. Clique em "Novo Lançamento" para criar.'}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredLancamentos.map((lanc) => {
                          const total = (lanc.valor_principal || 0) + (lanc.juros || 0) + (lanc.acrecimos || 0)
                          const isSelected = selectedIds.has(lanc.id)
                          const conta = lanc.conta_id ? contaById.get(lanc.conta_id) : undefined
                          return (
                            <TableRow key={lanc.id} selected={isSelected} sx={{ '&:hover': { bgcolor: isSelected ? 'action.selected' : 'action.hover' } }}>
                              <TableCell style={{ width: 48 }}>
                                <Checkbox
                                  checked={isSelected}
                                  onChange={() => toggleSelection(lanc.id)}
                                  size="small"
                                />
                              </TableCell>
                              <TableCell>{new Date(lanc.data_lancamento).toLocaleDateString('pt-BR')}</TableCell>
                              <TableCell>
                                <Chip
                                  label={lanc.tipo === 'debito' ? 'Débito' : 'Crédito'}
                                  size="small"
                                  color={lanc.tipo === 'debito' ? 'error' : 'success'}
                                />
                              </TableCell>
                              <TableCell>
                                {conta ? (
                                  <Chip
                                    icon={isCartaoTipo(conta.tipo) ? <CreditCard size={12} /> : undefined}
                                    label={conta.nome}
                                    size="small"
                                    variant="outlined"
                                    color={isCartaoTipo(conta.tipo) ? 'secondary' : 'default'}
                                  />
                                ) : '-'}
                              </TableCell>
                              <TableCell>{lanc.descricao}</TableCell>
                              <TableCell>{formatBRL(lanc.valor_principal)}</TableCell>
                              <TableCell>{formatBRL(lanc.juros || 0)}</TableCell>
                              <TableCell>{formatBRL(lanc.acrecimos || 0)}</TableCell>
                              <TableCell sx={{ fontWeight: 600, color: lanc.tipo === 'debito' ? 'error.main' : 'success.main' }}>
                                {formatBRL(total)}
                              </TableCell>
                              <TableCell>
                                <Chip
                                  label={lanc.status}
                                  size="small"
                                  color={lanc.status === 'pago' ? 'success' : lanc.status === 'vencido' ? 'error' : lanc.status === 'cancelado' ? 'default' : 'warning'}
                                />
                              </TableCell>
                              <TableCell align="right">
                                <IconButton size="small" onClick={() => handleEdit(lanc)} edge="end" aria-label="Editar">
                                  <Edit size={18} />
                                </IconButton>
                              </TableCell>
                            </TableRow>
                          )
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </>
        )}
      </Box>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={deleteConfirm.open}
        onClose={closeDeleteConfirm}
        onConfirm={executeDelete}
        title="Confirmar Exclusão"
        message={deleteConfirm.ids.length > 1
          ? `Tem certeza que deseja excluir ${deleteConfirm.ids.length} lançamento(s)? Esta ação não pode ser desfeita.`
          : 'Tem certeza que deseja excluir este lançamento? Esta ação não pode ser desfeita.'
        }
        confirmText="Sim, Excluir"
        cancelText="Não"
        variant="danger"
      />

      {/* Dialog Pagar Fatura */}
      <Dialog open={payInvoiceDialog.open} onClose={() => setPayInvoiceDialog({ ...payInvoiceDialog, open: false })} maxWidth="xs" fullWidth>
        <DialogTitle>Pagar Fatura do Cartão</DialogTitle>
        <DialogContent>
          {payError && (
            <Alert severity="error" sx={{ mb: 2, mt: 1 }}>{payError}</Alert>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Alert severity="info">
              Quitar <strong>{payInvoiceDialog.ids.length}</strong> lançamento(s) de <strong>{payInvoiceDialog.cartaoNome}</strong> ({payInvoiceDialog.faturaMes}) no total de <strong>{formatBRL(payInvoiceDialog.total)}</strong>.
            </Alert>
            <FormControl fullWidth size="small">
              <InputLabel>Conta Bancária Pagadora</InputLabel>
              <Select
                value={payContaBancariaId}
                label="Conta Bancária Pagadora"
                onChange={(e) => setPayContaBancariaId(e.target.value)}
              >
                {contasBancarias.map((cb) => (
                  <MenuItem key={cb.id} value={cb.id.toString()}>{cb.nome}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              fullWidth
              size="small"
              label="Data do Pagamento"
              type="date"
              value={payDataPagamento}
              onChange={(e) => setPayDataPagamento(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPayInvoiceDialog({ ...payInvoiceDialog, open: false })}>Cancelar</Button>
          <Button variant="contained" color="success" onClick={handleConfirmPayInvoice}>
            Confirmar Pagamento
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog for new/edit lancamento */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {isFormCartao && <CreditCard size={18} color="secondary" />}
          {editingId ? 'Editar Lançamento' : 'Novo Lançamento'}
          {isFormCartao && <Chip size="small" label="Cartão de Crédito" />}
        </DialogTitle>
        <DialogContent>
          {saveError && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setSaveError(null)}>
              <AlertTitle>Erro ao salvar</AlertTitle>
              {saveError}
            </Alert>
          )}
          {isFormCartao && selectedFormConta && (() => {
            const limiteTotal = Number(selectedFormConta.limite_cartao || 0)
            const utilizado = limiteUtilizadoPorCartao.get(selectedFormConta.id) || 0
            const disponivel = Math.max(0, limiteTotal - utilizado)
            const valorNovo = parseFloat(formData.valor_principal) || 0
            const excedeu = !editingId && limiteTotal > 0 && valorNovo > disponivel
            return (
              <>
                <Alert severity={excedeu ? 'warning' : 'info'} sx={{ mb: 2, mt: 1 }}>
                  <strong>Cartão selecionado ({selectedFormConta.nome}):</strong>{' '}
                  Limite disponível: <strong>{formatBRL(disponivel)}</strong> de {formatBRL(limiteTotal)}
                  {selectedFormConta.dia_vencimento ? ` · Vencimento dia ${selectedFormConta.dia_vencimento}` : ''}.
                  {excedeu && ' Atenção: o valor informado excede o limite disponível!'}
                </Alert>
                {excedeu && (
                  <Box sx={{ mb: 2, mt: 1 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={Boolean(formData.limiteConfirmado)}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, limiteConfirmado: e.target.checked }))
                          }
                        />
                      }
                      label="Estou ciente e confirmo a prossecução mesmo excedendo o limite disponível"
                      labelPlacement="end"
                    />
                  </Box>
                )}
              </>
            )
          })()}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Tipo</InputLabel>
                  <Select
                    value={formData.tipo}
                    label="Tipo"
                    onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
                  >
                    <MenuItem value="debito">Débito</MenuItem>
                    <MenuItem value="credito">Crédito</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Conta (Bancária / Cartão)</InputLabel>
                  <Select
                    value={formData.conta_id}
                    label="Conta (Bancária / Cartão)"
                    onChange={(e) => handleContaChange(e.target.value)}
                  >
                    <MenuItem value="">Nenhuma</MenuItem>
                    {contas.map((c) => (
                      <MenuItem key={c.id} value={c.id.toString()}>
                        {c.nome} {isCartaoTipo(c.tipo) ? '(Cartão)' : '(Bancária)'}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  label={isFormCartao && !editingId && Number(formData.total_parcelas) > 1 ? `Descrição da Conta (Parcela ${formData.parcelas_select || 1}/${formData.total_parcelas || 1})` : 'Descrição da Conta'}
                  value={formData.descricao}
                  onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  required
                />
                {isFormCartao && !editingId && Number(formData.total_parcelas) > 1 && (
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                    Parcela {formData.parcelas_select || 1} de {formData.total_parcelas}
                  </Typography>
                )}
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Categoria</InputLabel>
                  <Select
                    value={formData.categoria_id}
                    label="Categoria"
                    onChange={(e) => setFormData({ ...formData, categoria_id: e.target.value })}
                  >
                    <MenuItem value="">Nenhuma</MenuItem>
                    {categorias.map((c) => (
                      <MenuItem key={c.id} value={c.id.toString()}>{c.nome}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Forma de Pagamento</InputLabel>
                  <Select
                    value={formData.forma_pagamento_id}
                    label="Forma de Pagamento"
                    onChange={(e) => setFormData({ ...formData, forma_pagamento_id: e.target.value })}
                  >
                    <MenuItem value="">Nenhuma</MenuItem>
                    {formasPagamento.map((f) => (
                      <MenuItem key={f.id} value={f.id.toString()}>{f.nome}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Centro de Custo</InputLabel>
                  <Select
                    value={formData.centro_custo_id}
                    label="Centro de Custo"
                    onChange={(e) => setFormData({ ...formData, centro_custo_id: e.target.value })}
                  >
                    <MenuItem value="">Nenhum</MenuItem>
                    {centrosCusto.map((c) => (
                      <MenuItem key={c.id} value={c.id.toString()}>{c.nome}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Cliente/Fornecedor</InputLabel>
                  <Select
                    value={formData.cliente_id}
                    label="Cliente/Fornecedor"
                    onChange={(e) => setFormData({ ...formData, cliente_id: e.target.value })}
                  >
                    <MenuItem value="">Nenhum</MenuItem>
                    {clientes.map((c) => (
                      <MenuItem key={c.id} value={c.id.toString()}>{c.nome} (Cliente)</MenuItem>
                    ))}
                    {fornecedores.map((f) => (
                      <MenuItem key={f.id} value={f.id.toString()}>{f.nome} (Fornecedor)</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={4}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={formData.status}
                    label="Status"
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <MenuItem value="pendente">Pendente</MenuItem>
                    <MenuItem value="pago">Pago</MenuItem>
                    <MenuItem value="vencido">Vencido</MenuItem>
                    <MenuItem value="cancelado">Cancelado</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              {!editingId && (isFormCartao || !!selectedFormConta) && (
                <Grid item xs={12} sm={4}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Parcelas no Cartão</InputLabel>
                    <Select
                      value={formData.parcelas_select}
                      label="Parcelas no Cartão"
                      onChange={(e) => {
                        const selected = e.target.value
                        if (selected === 'personalizado') {
                          // Switch to custom mode
                          setFormData((prev) => ({
                            ...prev,
                            parcelas_select: selected,
                            total_parcelas: prev.parcelas_custom || '3',
                          }))
                        } else {
                          // Standard mode
                          setFormData((prev) => ({
                            ...prev,
                            parcelas_select: selected,
                            total_parcelas: selected,
                          }))
                        }
                        // Trigger preview calculation
                        if (selected !== 'personalizado' && selected !== '') {
                          const numParcelas = parseInt(selected, 10)
                          const valorPrincipal = parseFloat(String(formData.valor_principal || '0'))
                          const juros = parseFloat(String(formData.juros || '0'))
                          const acrecimos = parseFloat(String(formData.acrecimos || '0'))
                          const valorTotal = valorPrincipal + juros + acrecimos
                          if (!isNaN(valorPrincipal) && valorPrincipal > 0 && numParcelas > 0) {
                            // Calculate installment values (inclui juros e acréscimos no total distribuído)
                            const { valorBase, diferencaCentavos, primeiraParcela, outrasParcelas } =
                              calcularParcelas(valorTotal, numParcelas)

                            // Calculate due dates baseadas na data de vencimento (mesmo critério do servidor)
                            const dataBase = formData.data_vencimento || formData.data_lancamento
                            const conta = contaById.get(parseInt(formData.conta_id, 10) || 0)
                            const diaVencCartao = isFormCartao && conta ? conta.dia_vencimento : null
                            let datasVencimento: string[] = []
                            for (let i = 0; i < numParcelas; i++) {
                              datasVencimento.push(addMonthsToDateStr(dataBase, i, diaVencCartao))
                            }

                            // Store calculated data for preview
                            setFormData((prev) => ({
                              ...prev,
                              valorBase,
                              diferencaCentavos,
                              primeiraParcela,
                              outrasParcelas,
                              datasVencimento,
                            }))
                          }
                        }
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, "personalizado"].map((p) => (
                        <MenuItem key={p} value={String(p)}>
                          {p === 1 ? '1x (À vista na fatura)' : p === 'personalizado' ? 'Personalizado (1-12x)' : `${p}x mensais`}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              )}
              {formData.parcelas_select === 'personalizado' && !editingId && (isFormCartao || !!selectedFormConta) && (
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Número de Parcelas (1-12)"
                      type="number"
                      value={formData.parcelas_custom}
                      onChange={(e) => {
                        const value = e.target.value
                        const num = parseInt(value, 10)
                        if (!isNaN(num) && num >= 1 && num <= 12) {
                          setFormData((prev) => ({
                            ...prev,
                            parcelas_custom: value,
                            total_parcelas: value,
                          }))
                          // Trigger preview calculation with custom value
                          const valorPrincipal = parseFloat(String(formData.valor_principal || '0'))
                          const juros = parseFloat(String(formData.juros || '0'))
                          const acrecimos = parseFloat(String(formData.acrecimos || '0'))
                          const valorTotal = valorPrincipal + juros + acrecimos
                          if (!isNaN(valorPrincipal) && valorPrincipal > 0) {
                            const { valorBase, diferencaCentavos, primeiraParcela, outrasParcelas } =
                              calcularParcelas(valorTotal, num)

                            const dataBase = formData.data_vencimento || formData.data_lancamento
                            const conta = contaById.get(parseInt(formData.conta_id, 10) || 0)
                            const diaVencCartao = isFormCartao && conta ? conta.dia_vencimento : null
                            let datasVencimento: string[] = []
                            for (let i = 0; i < num; i++) {
                              datasVencimento.push(addMonthsToDateStr(dataBase, i, diaVencCartao))
                            }

                            setFormData((prev) => ({
                              ...prev,
                              valorBase,
                              diferencaCentavos,
                              primeiraParcela,
                              outrasParcelas,
                              datasVencimento,
                            }))
                          }
                        } else if (value === '') {
                          // Allow empty during typing
                          setFormData((prev) => ({ ...prev, parcelas_custom: value }))
                        }
                      }}
                      inputProps={{ min: 1, max: 12, step: 1 }}
                      helperText="Digite um número entre 1 e 12"
                      error={formData.parcelas_custom !== '' && (parseInt(formData.parcelas_custom, 10) < 1 || parseInt(formData.parcelas_custom, 10) > 12)}
                    />
                  </Grid>
                )}
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  size="small"
                  label={isFormCartao && Number(formData.total_parcelas) > 1 ? 'Valor Total da Compra' : 'Valor Principal'}
                  helperText={isFormCartao && Number(formData.total_parcelas) > 1 ? 'Este valor será distribuído entre as parcelas.' : undefined}
                  type="number"
                  value={formData.valor_principal}
                  onChange={(e) => setFormData({ ...formData, valor_principal: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Juros"
                  type="number"
                  value={formData.juros}
                  onChange={(e) => setFormData({ ...formData, juros: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Acréscimos"
                  type="number"
                  value={formData.acrecimos}
                  onChange={(e) => setFormData({ ...formData, acrecimos: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Data de Lançamento"
                  type="date"
                  value={formData.data_lancamento}
                  onChange={(e) => {
                    const novaData = e.target.value
                    setFormData((prev) => ({
                      ...prev,
                      data_lancamento: novaData,
                      data_vencimento:
                        isFormCartao && selectedFormConta
                          ? calcularVencimentoFatura(novaData, selectedFormConta.dia_vencimento, selectedFormConta.dia_fechamento)
                          : prev.data_vencimento,
                    }))
                  }}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Data de Vencimento"
                  type="date"
                  value={formData.data_vencimento}
                  onChange={(e) => setFormData({ ...formData, data_vencimento: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Data de Pagamento"
                  type="date"
                  value={formData.data_pagamento}
                  onChange={(e) => setFormData({ ...formData, data_pagamento: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  label="Observação"
                  multiline
                  rows={3}
                  value={formData.observacao}
                  onChange={(e) => setFormData({ ...formData, observacao: e.target.value })}
                />
              </Grid>
              {/* Preview of calculated installments */}
              {formData.datasVencimento && formData.datasVencimento.length > 0 && Number(formData.total_parcelas) > 1 && (
                <Grid item xs={12}>
                  <Card sx={{ mt: 2, border: '1px dashed', borderColor: 'secondary.main' }}>
                    <CardContent>
                      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                        Preview de Parcelas {formData.parcelas_select === 'personalizado' ? ' (personalizado)' : ''}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                        Total: {formatBRL(
                          (Number(formData.valor_principal || 0) + Number(formData.juros || 0) + Number(formData.acrecimos || 0))
                        )} em {formData.total_parcelas}x
                      </Typography>
                      <Box sx={{ maxHeight: 160, overflowY: 'auto', borderTop: '1px solid', borderColor: 'divider', pt: 1 }}>
                        {formData.datasVencimento.map((data, i) => {
                          const parcelaValor =
                            i === 0 ? Number(formData.primeiraParcela || 0) : Number(formData.outrasParcelas || 0)
                          return (
                            <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderBottom: i === formData.datasVencimento.length - 1 ? 0 : '1px solid', borderColor: 'divider' }}>
                              <Typography variant="body2" color="text.primary">
                                Parcela {i + 1}: {new Date(data).toLocaleDateString('pt-BR')}
                              </Typography>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {formatBRL(parcelaValor)}
                              </Typography>
                            </Box>
                          )
                        })}
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              )}
            </Grid>
          </Box>
        </DialogContent>
        <Box sx={{ px: 3, pb: 2 }}>
          <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 500 }}>
            Anexos
          </Typography>
          <FileUpload
            files={uploadedFiles}
            onFilesChange={setUploadedFiles}
            uploadedUrls={uploadedUrls}
            onUploadedUrlsChange={setUploadedUrls}
          />
        </Box>
        <DialogActions>
          <Button onClick={() => { setOpenDialog(false); setEditingId(null); resetForm() }}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate}>
            {editingId ? 'Atualizar' : 'Salvar'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  )
}
