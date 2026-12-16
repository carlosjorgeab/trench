'use client'

import { useState, useEffect } from 'react'
import { AppShell } from '../../components/AppShell'
import { Box, Grid, Card, CardContent, Typography, Button, TextField, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Chip, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Switch, FormControlLabel, FormControl, InputLabel, Select, MenuItem } from '@mui/material'
import { Building2, Plus, Edit, Trash2, Search } from 'lucide-react'
import { getValidAuthHeader } from '../../lib/supabase-auth-helper'
import { useSupabase } from '../../lib/supabase-context'
import { usePermission } from '../../lib/permission-context'

interface Empresa {
  id: number
  nome: string
  cnpj: string
  email: string
  grupo_empresarial_id: number | null
  ativo: boolean
  created_at: string
}

export default function EmpresasPage() {
  const { supabase } = useSupabase()
  const { hasPermission } = usePermission()

  const getAuthHeaders = async () => {
    return await getValidAuthHeader(supabase)
  }

  const canViewEmpresas = hasPermission('cadastros', 'visualizar')
  const canCreateEmpresa = hasPermission('cadastros', 'criar')
  const canEditEmpresa = hasPermission('cadastros', 'editar')
  const canDeleteEmpresa = hasPermission('cadastros', 'excluir')
  const canExportEmpresa = hasPermission('cadastros', 'exportar')

  const [empresas, setEmpresas] = useState<Empresa[]>([])
  const [loading, setLoading] = useState(false)
  const [openDialog, setOpenDialog] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [grupos, setGrupos] = useState<{ id: number; nome: string }[]>([])
  const [formData, setFormData] = useState({
    nome: '',
    cnpj: '',
    email: '',
    grupo_empresarial_id: '',
    ativo: true,
  })

  const fetchEmpresas = async () => {
    setLoading(true)
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/empresas', { headers })
      const data = await res.json()
      if (data.success) {
        setEmpresas(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching empresas:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchGrupos = async () => {
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/grupos-empresariais', { headers })
      const json = await res.json()
      if (json.success) {
        setGrupos((json.data || []).map((g: any) => ({ id: g.id, nome: g.nome })))
      }
    } catch (error) {
      console.error('Error fetching grupos:', error)
    }
  }

  useEffect(() => {
    fetchEmpresas()
    fetchGrupos()
  }, [])

  const handleCreate = async () => {
    try {
      const method = editingId ? 'PUT' : 'POST'
      const body = editingId ? { id: editingId, ...formData } : formData
      
      const headers = await getAuthHeaders()
      const res = await fetch('/api/empresas', {
        method,
        headers,
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (data.success) {
        setOpenDialog(false)
        setEditingId(null)
        setFormData({ nome: '', cnpj: '', email: '', grupo_empresarial_id: '', ativo: true })
        fetchEmpresas()
      }
    } catch (error) {
      console.error('Error saving empresa:', error)
    }
  }

  const handleEdit = (empresa: Empresa) => {
    setEditingId(empresa.id)
    setFormData({
      nome: empresa.nome,
      cnpj: empresa.cnpj || '',
      email: empresa.email || '',
      grupo_empresarial_id: empresa.grupo_empresarial_id?.toString() || '',
      ativo: empresa.ativo,
    })
    setOpenDialog(true)
  }

  const handleDelete = async (id: number) => {
    if (confirm('Tem certeza que deseja deletar esta empresa?')) {
      try {
        const headers = await getAuthHeaders()
        await fetch(`/api/empresas?id=${id}`, { method: 'DELETE', headers })
        fetchEmpresas()
      } catch (error) {
        console.error('Error deleting empresa:', error)
      }
    }
  }

  return (
    <AppShell
      title="Empresas do Grupo"
      subtitle="Estrutura multi-empresa, filiais, matriz e participações societárias"
      breadcrumbs={[{ label: 'Início', href: '/dashboard' }, { label: 'Cadastros', href: '/cadastros' }, { label: 'Empresas' }]}
      actions={
        <Button
          variant="contained"
          size="small"
          startIcon={<Plus size={16} />}
          onClick={() => {
            setEditingId(null)
            setFormData({ nome: '', cnpj: '', email: '', grupo_empresarial_id: '', ativo: true })
            setOpenDialog(true)
          }}
        >
          Nova Empresa
        </Button>
      }
    >
      <Card elevation={0}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Empresas Cadastradas
            </Typography>
            <TextField
              size="small"
              placeholder="Buscar empresa..."
              InputProps={{
                startAdornment: <Search size={18} style={{ marginRight: 8, color: '#999' }} />,
              }}
              sx={{ width: { xs: '100%', sm: 260 } }}
            />
          </Box>
          <TableContainer component={Paper} elevation={0} sx={{ overflowX: 'auto', width: '100%' }}>
            <Table sx={{ minWidth: 560 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Nome</TableCell>
                      <TableCell>CNPJ</TableCell>
                      <TableCell>Email</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Ações</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {empresas.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                          <Typography color="text.secondary">
                            {loading ? 'Carregando...' : 'Nenhuma empresa cadastrada. Clique em "Nova Empresa" para criar.'}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      empresas.map((empresa) => (
                        <TableRow key={empresa.id}>
                          <TableCell sx={{ fontWeight: 500 }}>{empresa.nome}</TableCell>
                          <TableCell>{empresa.cnpj || '-'}</TableCell>
                          <TableCell>{empresa.email || '-'}</TableCell>
                          <TableCell>
                            <Chip
                              label={empresa.ativo ? 'Ativo' : 'Inativo'}
                              size="small"
                              color={empresa.ativo ? 'success' : 'default'}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <IconButton size="small" onClick={() => handleEdit(empresa)}>
                              <Edit size={16} />
                            </IconButton>
                            <IconButton size="small" color="error" onClick={() => handleDelete(empresa.id)}>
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
        <DialogTitle>{editingId ? 'Editar Empresa' : 'Nova Empresa'}</DialogTitle>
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
            <TextField
              fullWidth
              size="small"
              label="CNPJ"
              value={formData.cnpj}
              onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              label="Email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
            <FormControl fullWidth size="small">
              <InputLabel>Grupo Empresarial</InputLabel>
              <Select
                value={formData.grupo_empresarial_id}
                label="Grupo Empresarial"
                onChange={(e) => setFormData({ ...formData, grupo_empresarial_id: e.target.value })}
              >
                <MenuItem value="">Nenhum</MenuItem>
                {grupos.map((g) => (
                  <MenuItem key={g.id} value={g.id.toString()}>{g.nome}</MenuItem>
                ))}
              </Select>
            </FormControl>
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
          <Button onClick={() => setOpenDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate}>
            {editingId ? 'Atualizar' : 'Salvar'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  )
}
