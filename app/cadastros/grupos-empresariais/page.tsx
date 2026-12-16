'use client'

import { useState, useEffect } from 'react'
import { AppShell } from '../../components/AppShell'
import { Box, Card, CardContent, Typography, Button, TextField, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Chip, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Switch, FormControlLabel, Alert, Collapse } from '@mui/material'
import { Building2, Plus, Edit, Trash2, Search, ChevronDown, ChevronRight } from 'lucide-react'
import { getValidAuthHeader } from '../../lib/supabase-auth-helper'
import { useSupabase } from '../../lib/supabase-context'
import { usePermission } from '../../lib/permission-context'

interface GrupoEmpresarial {
  id: number
  nome: string
  cnpj: string | null
  email: string | null
  imagem: string | null
  ativo: boolean
  created_at: string
}

interface EmpresaSubordinada {
  id: number
  nome: string
  cnpj: string | null
  email: string | null
  tipo_empresa: string | null
  ativo: boolean
}

const emptyForm = {
  nome: '',
  cnpj: '',
  email: '',
  imagem: '',
  ativo: true,
}

export default function GruposEmpresariaisPage() {
  const { supabase } = useSupabase()
  const { isSystemAdmin, hasPermission } = usePermission()

  const getAuthHeaders = async () => {
    return await getValidAuthHeader(supabase)
  }

  const canCreate = hasPermission('acesso', 'criar')
  const canEdit = hasPermission('acesso', 'editar')
  const canDelete = hasPermission('acesso', 'excluir')

  const [items, setItems] = useState<GrupoEmpresarial[]>([])
  const [empresasPorGrupo, setEmpresasPorGrupo] = useState<Record<number, EmpresaSubordinada[]>>({})
  const [gruposAbertos, setGruposAbertos] = useState<Set<number>>(new Set())
  const [searchTerm, setSearchTerm] = useState('')
  const [openDialog, setOpenDialog] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [formData, setFormData] = useState(emptyForm)

  const fetchItems = async () => {
    if (!isSystemAdmin) return
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/grupos-empresariais', { headers })
      const json = await res.json()
      if (json.success) {
        setItems(json.data || [])
      }
    } catch (error) {
      console.error('Erro ao buscar grupos empresariais:', error)
    }
  }

  const fetchEmpresasDoGrupo = async (grupoId: number) => {
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(`/api/grupos-empresariais/empresas?grupo_id=${grupoId}`, { headers })
      const json = await res.json()
      if (json.success) {
        setEmpresasPorGrupo(prev => ({ ...prev, [grupoId]: json.data || [] }))
      }
    } catch (error) {
      console.error('Erro ao buscar empresas do grupo:', error)
    }
  }

  const toggleGrupo = (grupoId: number) => {
    const novos = new Set(gruposAbertos)
    if (novos.has(grupoId)) {
      novos.delete(grupoId)
    } else {
      novos.add(grupoId)
      if (!empresasPorGrupo[grupoId]) {
        fetchEmpresasDoGrupo(grupoId)
      }
    }
    setGruposAbertos(novos)
  }

  useEffect(() => {
    fetchItems()
  }, [isSystemAdmin])

  const filteredItems = items.filter(item => {
    if (!searchTerm) return true
    const q = searchTerm.toLowerCase()
    return item.nome?.toLowerCase().includes(q) || item.cnpj?.toLowerCase().includes(q)
  })

  const handleOpenDialog = (item?: GrupoEmpresarial) => {
    if (item) {
      setEditingId(item.id)
      setFormData({ nome: item.nome || '', cnpj: item.cnpj || '', email: item.email || '', imagem: item.imagem || '', ativo: item.ativo !== false })
    } else {
      setEditingId(null)
      setFormData(emptyForm)
    }
    setSaveError(null)
    setOpenDialog(true)
  }

  const handleSave = async () => {
    setSaveError(null)
    if (!formData.nome.trim()) {
      setSaveError('Nome do grupo é obrigatório.')
      return
    }
    try {
      const method = editingId ? 'PUT' : 'POST'
      const body = { ...(editingId ? { id: editingId } : {}), nome: formData.nome.trim(), cnpj: formData.cnpj || null, email: formData.email || null, imagem: formData.imagem || null, ativo: formData.ativo }
      const headers = await getAuthHeaders()
      const res = await fetch('/api/grupos-empresariais', { method, headers, body: JSON.stringify(body) })
      const json = await res.json()
      if (json.success) {
        setOpenDialog(false)
        setEditingId(null)
        setFormData(emptyForm)
        fetchItems()
      } else {
        setSaveError(json.error || 'Erro ao salvar grupo empresarial')
      }
    } catch {
      setSaveError('Erro de conexão ao salvar')
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Tem certeza que deseja deletar este grupo empresarial?')) return
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(`/api/grupos-empresariais?id=${id}`, { method: 'DELETE', headers })
      const json = await res.json()
      if (json.success) fetchItems()
    } catch (error) {
      console.error('Error deleting grupo:', error)
    }
  }

  const handleToggleActive = async (item: GrupoEmpresarial) => {
    try {
      const headers = await getAuthHeaders()
      await fetch('/api/grupos-empresariais', { method: 'PUT', headers, body: JSON.stringify({ id: item.id, ativo: !item.ativo }) })
      fetchItems()
    } catch (error) {
      console.error('Error toggling active:', error)
    }
  }

  if (!isSystemAdmin) {
    return <AppShell title="Grupos Empresariais"><Alert severity="error">Acesso restrito a admin_sistema.</Alert></AppShell>
  }

  return (
    <AppShell
      title="Grupos Empresariais"
      subtitle="Gerencie grupos empresariais e suas empresas subordinadas"
      breadcrumbs={[{ label: 'Início', href: '/dashboard' }, { label: 'Cadastros', href: '/cadastros' }, { label: 'Grupos Empresariais' }]}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Building2 size={24} />
          <Typography variant="h5" sx={{ fontWeight: 600 }}>Grupos Empresariais</Typography>
        </Box>
        {canCreate && (
          <Button variant="contained" startIcon={<Plus />} onClick={() => handleOpenDialog()}>Novo Grupo</Button>
        )}
      </Box>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <TextField
            fullWidth
            size="small"
            placeholder="Buscar por nome ou CNPJ..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            InputProps={{ startAdornment: <Search size={18} style={{ marginRight: 8 }} /> }}
          />
        </CardContent>
      </Card>

      <Card>
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell width={40}></TableCell>
                <TableCell>Nome</TableCell>
                <TableCell>CNPJ</TableCell>
                <TableCell>E-mail</TableCell>
                <TableCell>Empresas</TableCell>
                <TableCell>Ativo</TableCell>
                <TableCell align="center">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography color="text.secondary" sx={{ py: 4 }}>Nenhum grupo empresarial cadastrado.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredItems.map(item => {
                  const aberto = gruposAbertos.has(item.id)
                  const empresas = empresasPorGrupo[item.id] || []
                  return (
                    <>
                      <TableRow key={item.id} hover>
                        <TableCell>
                          <IconButton size="small" onClick={() => toggleGrupo(item.id)}>
                            {aberto ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          </IconButton>
                        </TableCell>
                        <TableCell>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{item.nome}</Typography>
                        </TableCell>
                        <TableCell>{item.cnpj || '-'}</TableCell>
                        <TableCell>{item.email || '-'}</TableCell>
                        <TableCell>
                          <Chip label={empresas.length || (aberto ? 0 : '?')} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Switch checked={item.ativo} onChange={() => handleToggleActive(item)} color="success" size="small" />
                        </TableCell>
                        <TableCell align="center">
                          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                            {canEdit && <IconButton size="small" onClick={() => handleOpenDialog(item)}><Edit size={16} /></IconButton>}
                            {canDelete && <IconButton size="small" color="error" onClick={() => handleDelete(item.id)}><Trash2 size={16} /></IconButton>}
                          </Box>
                        </TableCell>
                      </TableRow>
                      <TableRow key={`${item.id}-empresas`}>
                        <TableCell colSpan={7} sx={{ py: 0, border: aberto ? undefined : 'none' }}>
                          <Collapse in={aberto} timeout="auto" unmountOnExit>
                            <Box sx={{ pl: 6, pb: 2 }}>
                              {empresas.length === 0 ? (
                                <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                                  Nenhuma empresa vinculada a este grupo.
                                </Typography>
                              ) : (
                                <Table size="small">
                                  <TableHead>
                                    <TableRow>
                                      <TableCell>Empresa</TableCell>
                                      <TableCell>CNPJ</TableCell>
                                      <TableCell>Tipo</TableCell>
                                      <TableCell>Ativo</TableCell>
                                    </TableRow>
                                  </TableHead>
                                  <TableBody>
                                    {empresas.map(emp => (
                                      <TableRow key={emp.id}>
                                        <TableCell>{emp.nome}</TableCell>
                                        <TableCell>{emp.cnpj || '-'}</TableCell>
                                        <TableCell>{emp.tipo_empresa || '-'}</TableCell>
                                        <TableCell>
                                          <Chip label={emp.ativo ? 'Sim' : 'Não'} size="small" color={emp.ativo ? 'success' : 'default'} />
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              )}
                            </Box>
                          </Collapse>
                        </TableCell>
                      </TableRow>
                    </>
                  )
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingId ? 'Editar Grupo Empresarial' : 'Novo Grupo Empresarial'}</DialogTitle>
        <DialogContent>
          {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField fullWidth label="Nome do Grupo" value={formData.nome} onChange={e => setFormData({ ...formData, nome: e.target.value })} required />
            <TextField fullWidth label="CNPJ" value={formData.cnpj} onChange={e => setFormData({ ...formData, cnpj: e.target.value })} />
            <TextField fullWidth label="E-mail" type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} />
            <TextField fullWidth label="Imagem (URL)" value={formData.imagem} onChange={e => setFormData({ ...formData, imagem: e.target.value })} />
            <FormControlLabel control={<Switch checked={formData.ativo} onChange={e => setFormData({ ...formData, ativo: e.target.checked })} color="success" />} label="Ativo" />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleSave}>Salvar</Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  )
}