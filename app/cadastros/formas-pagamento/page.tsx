'use client'

import { useState, useEffect } from 'react'
import { AppShell } from '../../components/AppShell'
import { Box, Grid, Card, CardContent, Typography, Button, TextField, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Chip, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Switch, FormControlLabel, FormControl, InputLabel, Select, MenuItem, Alert } from '@mui/material'
import { DollarSign, Plus, Edit, Trash2, Search } from 'lucide-react'
import { useAppUser } from '../../lib/user-context'
import { getValidAuthHeader } from '../../lib/supabase-auth-helper'
import { useSupabase } from '../../lib/supabase-context'
import { usePermission } from '../../lib/permission-context'

interface Item {
  id: number
  nome: string
  ativo: boolean
  created_at: string
}

export default function FormasdePagamentoPage() {
  const { appUser } = useAppUser()
  const { supabase } = useSupabase()
  const { hasPermission } = usePermission()

  const getAuthHeaders = async () => {
    const header = await getValidAuthHeader(supabase)
    return {
      'Content-Type': 'application/json',
      ...header
    }
  }

  const canViewFormasPagamento = hasPermission('cadastros', 'visualizar')
  const canCreateFormaPagamento = hasPermission('cadastros', 'criar')
  const canEditFormaPagamento = hasPermission('cadastros', 'editar')
  const canDeleteFormaPagamento = hasPermission('cadastros', 'excluir')
  const canExportFormaPagamento = hasPermission('cadastros', 'exportar')

  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(false)
  const [openDialog, setOpenDialog] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    nome: '',
    ativo: true,
  })

  const fetchItems = async () => {
    if (!appUser?.empresa_id) return
    setLoading(true)
    try {
      const res = await fetch(`/api/formas-pagamento?empresa_id=${appUser.empresa_id}`, {
        headers: await getAuthHeaders()
      })
      const data = await res.json()
      if (data.success) {
        setItems(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching formas-pagamento:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchItems()
  }, [appUser?.empresa_id])

  const handleCreate = async () => {
    setSaveError(null)
    if (!appUser?.empresa_id) {
      setSaveError('Usuário não vinculado a nenhuma empresa.')
      return
    }
    try {
      const method = editingId ? 'PUT' : 'POST'
      const body = editingId ? { id: editingId, ...formData, empresa_id: appUser.empresa_id } : { ...formData, empresa_id: appUser.empresa_id }

      const res = await fetch('/api/formas-pagamento', {
        method,
        headers: await getAuthHeaders(),
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (data.success) {
        setOpenDialog(false)
        setEditingId(null)
        setFormData({
          nome: '',
          ativo: true,
        })
        fetchItems()
      } else {
        setSaveError(data.error || 'Erro ao salvar forma de pagamento')
      }
    } catch (error) {
      console.error('Error saving formas-pagamento:', error)
      setSaveError('Erro de conexão ao salvar')
    }
  }

  const handleEdit = (item: Item) => {
    setEditingId(item.id)
    setFormData({
      nome: item.nome || '',
      ativo: item.ativo !== false,
    })
    setOpenDialog(true)
  }

  const handleDelete = async (id: number) => {
    if (confirm('Tem certeza que deseja deletar?')) {
      try {
        await fetch(`/api/formas-pagamento?id=${id}`, {
          method: 'DELETE',
          headers: await getAuthHeaders()
        })
        fetchItems()
      } catch (error) {
        console.error('Error deleting formas-pagamento:', error)
      }
    }
  }

  return (
    <AppShell
      title="Formas de Pagamento"
      subtitle="PIX, Boletos bancários, TED, Cartão de Crédito e transferências"
      breadcrumbs={[{ label: 'Início', href: '/dashboard' }, { label: 'Cadastros', href: '/cadastros' }, { label: 'Formas de Pagamento' }]}
      actions={
        <Button
          variant="contained"
          size="small"
          startIcon={<Plus size={16} />}
          onClick={() => {
            setEditingId(null)
            setFormData({
              nome: '',
              ativo: true,
            })
            setOpenDialog(true)
          }}
        >
          Nova Forma de Pagamento
        </Button>
      }
    >
      <Card elevation={0}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Formas de Pagamento Cadastradas
            </Typography>
            <TextField
              size="small"
              placeholder="Buscar forma de pagamento..."
              InputProps={{
                startAdornment: <Search size={18} style={{ marginRight: 8, color: '#999' }} />,
              }}
              sx={{ width: { xs: '100%', sm: 260 } }}
            />
          </Box>
          <TableContainer component={Paper} elevation={0} sx={{ overflowX: 'auto', width: '100%' }}>
            <Table sx={{ minWidth: 500 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Nome</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">
                        {loading ? 'Carregando...' : 'Nenhum registro cadastrado. Clique em "Novo" para criar.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{item.nome}</TableCell>
                      <TableCell>
                        <Chip
                          label={item.ativo !== false ? 'Ativo' : 'Inativo'}
                          size="small"
                          color={item.ativo !== false ? 'success' : 'default'}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <IconButton size="small" onClick={() => handleEdit(item)}>
                          <Edit size={16} />
                        </IconButton>
                        <IconButton size="small" color="error" onClick={() => handleDelete(item.id)}>
                          <Trash2 size={16} />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingId ? 'Editar' : 'Novo'} Formas de Pagamento</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField
              fullWidth
              size="small"
              label="Nome"
              value={formData.nome}
              onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
              required
            />
            <FormControlLabel
              control={
                <Switch
                  checked={formData.ativo}
                  onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                />
              }
              label="Ativo"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setOpenDialog(false); setEditingId(null); setFormData({
              nome: '',
              ativo: true,
            });
          }} >Cancelar</Button>
          <Button variant="contained" onClick={handleCreate}>
            {editingId ? 'Atualizar' : 'Salvar'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  )
}
