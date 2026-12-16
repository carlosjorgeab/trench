'use client'

import { useState, useEffect } from 'react'
import { AppShell } from '../../components/AppShell'
import { Box, Grid, Card, CardContent, Typography, Button, TextField, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Chip, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Switch, FormControlLabel, FormControl, InputLabel, Select, MenuItem, Alert } from '@mui/material'
import { TrendingUp, Plus, Edit, Trash2, Search } from 'lucide-react'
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

export default function CentrosdeCustoPage() {
  const { appUser } = useAppUser()
  const { supabase } = useSupabase()
  const { hasPermission } = usePermission()

  const getAuthHeaders = async () => {
    return await getValidAuthHeader(supabase)
  }

  const canViewCentrosCustos = hasPermission('cadastros', 'visualizar')
  const canCreateCentroCusto = hasPermission('cadastros', 'criar')
  const canEditCentroCusto = hasPermission('cadastros', 'editar')
  const canDeleteCentroCusto = hasPermission('cadastros', 'excluir')
  const canExportCentroCusto = hasPermission('cadastros', 'exportar')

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
      const headers = await getAuthHeaders()
      const res = await fetch(`/api/centros-custos?empresa_id=${appUser.empresa_id}`, { headers })
      const data = await res.json()
      if (data.success) {
        setItems(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching centros-custos:', error)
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
      
      const headers = await getAuthHeaders()
      const res = await fetch('/api/centros-custos', {
        method,
        headers,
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
        setSaveError(data.error || 'Erro ao salvar centro de custo')
      }
    } catch (error) {
      console.error('Error saving centros-custos:', error)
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
        const headers = await getAuthHeaders()
        await fetch(`/api/centros-custos?id=${id}`, { method: 'DELETE', headers })
        fetchItems()
      } catch (error) {
        console.error('Error deleting centros-custos:', error)
      }
    }
  }

  return (
    <AppShell
      title="Centros de Custos"
      subtitle="Departamentos, unidades de negócio, projetos e centros de resultado"
      breadcrumbs={[{ label: 'Início', href: '/dashboard' }, { label: 'Cadastros', href: '/cadastros' }, { label: 'Centros de Custos' }]}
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
          Novo Centro de Custo
        </Button>
      }
    >
      <Card elevation={0}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Centros de Custo Cadastrados
            </Typography>
            <TextField
              size="small"
              placeholder="Buscar centro de custo..."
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
        <DialogTitle>{editingId ? 'Editar' : 'Novo'} Centros de Custo</DialogTitle>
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
          <Button onClick={() => { setOpenDialog(false); setEditingId(null); setFormData({
      nome: '',
      ativo: true,
    }); }} >Cancelar</Button>
          <Button variant="contained" onClick={handleCreate}>
            {editingId ? 'Atualizar' : 'Salvar'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  )
}
