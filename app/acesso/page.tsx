'use client'

import { useState, useEffect } from 'react'
import { AppShell } from '../components/AppShell'
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  InputAdornment,
  Switch,
  Tooltip,
  Alert,
  Snackbar,
  Avatar,
  Divider,
  Tabs,
  Tab,
  useTheme,
  alpha,
  CircularProgress,
} from '@mui/material'
import {
  Users,
  Shield,
  ShieldCheck,
  Plus,
  Search,
  Edit,
  Trash2,
  KeyRound,
  UserPlus,
  CheckCircle2,
  Lock,
  Check,
  Sliders,
  Sparkles,
  Send,
  RefreshCw,
} from 'lucide-react'
import { useThemeConfig } from '../lib/theme-config-context'
import { useAppUser } from '../lib/user-context'
import { getValidAuthHeader } from '../lib/supabase-auth-helper'
import { useSupabase } from '../lib/supabase-context'
import { usePermission } from '../lib/permission-context'

interface UserItem {
  id: string
  nome: string
  email: string
  perfil: string
  ativo: boolean
  created_at: string
}

interface ModulePermission {
  id: string
  nome: string
  descricao: string
  visualizar: boolean
  criar: boolean
  editar: boolean
  excluir: boolean
  exportar: boolean
}

const initialModules: ModulePermission[] = [
  {
    id: 'dashboard',
    nome: 'Dashboard Geral',
    descricao: 'Acesso a métricas consolidadas e gráficos executivos',
    visualizar: true,
    criar: false,
    editar: false,
    excluir: false,
    exportar: true,
  },
  {
    id: 'financeiro',
    nome: 'Financeiro & Lançamentos',
    descricao: 'Entradas, saídas, anexos e conciliação bancária',
    visualizar: true,
    criar: true,
    editar: true,
    excluir: false,
    exportar: true,
  },
  {
    id: 'prestacao',
    nome: 'Prestação de Contas',
    descricao: 'Relatórios de prestação e auditoria contábil',
    visualizar: true,
    criar: true,
    editar: true,
    excluir: false,
    exportar: true,
  },
  {
    id: 'cotacao',
    nome: 'Cotação de Moedas',
    descricao: 'Taxas cambiais, histórico de USD/EUR e índices',
    visualizar: true,
    criar: false,
    editar: false,
    excluir: false,
    exportar: false,
  },
  {
    id: 'cadastros',
    nome: 'Cadastros Mestres',
    descricao: 'Clientes, fornecedores, contas e plano contábil',
    visualizar: true,
    criar: true,
    editar: true,
    excluir: false,
    exportar: true,
  },
  {
    id: 'acesso',
    nome: 'Gestão de Usuários & Permissões',
    descricao: 'Administração de acessos e concessão de privilégios',
    visualizar: false,
    criar: false,
    editar: false,
    excluir: false,
    exportar: false,
  },
  {
    id: 'configuracao',
    nome: 'Configurações do Sistema',
    descricao: 'Personalização visual de temas, cores e tipografia',
    visualizar: true,
    criar: false,
    editar: true,
    excluir: false,
    exportar: false,
  },
]

const roleLabels: Record<string, { label: string; color: 'primary' | 'secondary' | 'info' | 'warning' | 'default' | 'success' | 'error' }> = {
  admin_sistema: { label: 'Admin Sistema', color: 'error' },
  admin_empresa: { label: 'Admin Empresa', color: 'primary' },
  usuario: { label: 'Usuário', color: 'default' },
}

export default function AcessoPage() {
  const theme = useTheme()
  const { config } = useThemeConfig()
  const { appUser } = useAppUser()
  const { supabase } = useSupabase()
  const { hasPermission, isSystemAdmin } = usePermission()

  const canViewAcesso = hasPermission('acesso', 'visualizar')
  const canCreateUsuario = hasPermission('acesso', 'criar')
  const canEditUsuario = hasPermission('acesso', 'editar')
  const canDeleteUsuario = hasPermission('acesso', 'excluir')

  const getAuthHeaders = async () => {
    return await getValidAuthHeader(supabase)
  }

  // State
  const [users, setUsers] = useState<UserItem[]>([])
  const [modules, setModules] = useState<ModulePermission[]>(initialModules)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('todos')
  const [selectedUserForPerms, setSelectedUserForPerms] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState(0)
  const [loading, setLoading] = useState(false)

  // Dialog permissions granular state (per module, per action)
  const [dialogPermissions, setDialogPermissions] = useState<Record<string, ModulePermission>>({})

  // User Dialog State
  const [userDialogOpen, setUserDialogOpen] = useState(false)
  const [editingUserId, setEditingUserId] = useState<string | null>(null)
  const [userForm, setUserForm] = useState({
    nome: '',
    email: '',
    password: '',
    perfil: 'usuario',
    ativo: true,
  })

  // Feedback State
  const [snackbarOpen, setSnackbarOpen] = useState(false)
  const [snackbarMessage, setSnackbarMessage] = useState('')
  const [snackbarSeverity, setSnackbarSeverity] = useState<'success' | 'error'>('success')

  // Fetch data
  const fetchUsers = async () => {
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/usuarios', { headers })
      const json = await res.json()
      if (json.success) {
        setUsers(json.data.map((u: any) => ({
          id: u.id,
          nome: u.nome,
          email: u.email,
          perfil: u.perfil || 'usuario',
          ativo: u.ativo,
          created_at: u.created_at,
        })))
      }
    } catch (error) {
      console.error('Erro ao buscar usuários:', error)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [appUser])

  const showSnackbar = (message: string, severity: 'success' | 'error' = 'success') => {
    setSnackbarMessage(message)
    setSnackbarSeverity(severity)
    setSnackbarOpen(true)
  }

  const handleOpenUserDialog = async (userToEdit?: UserItem) => {
    if (userToEdit) {
      setEditingUserId(userToEdit.id)
      setUserForm({
        nome: userToEdit.nome,
        email: userToEdit.email,
        password: '',
        perfil: userToEdit.perfil,
        ativo: userToEdit.ativo,
      })

      // Carregar permissões existentes do usuário
      try {
        const headers = await getAuthHeaders()
        const res = await fetch(`/api/permissoes?usuario_id=${userToEdit.id}`, { headers })
        const json = await res.json()
        if (json.success) {
          const perms: Record<string, ModulePermission> = {}
          json.data.forEach((p: any) => {
            perms[p.modulo] = {
              id: p.modulo,
              nome: p.modulo,
              descricao: '',
              visualizar: p.visualizar,
              criar: p.criar,
              editar: p.editar,
              excluir: p.deletar,
              exportar: p.exportar,
            }
          })
          // Garantir que todos os módulos apareçam mesmo sem permissão salva
          initialModules.forEach((m) => {
            if (!perms[m.id]) {
              perms[m.id] = { ...m, visualizar: false, criar: false, editar: false, excluir: false, exportar: false }
            }
          })
          setDialogPermissions(perms)
        }
      } catch (error) {
        console.error('Erro ao carregar permissões:', error)
      }
    } else {
      setEditingUserId(null)
      setUserForm({
        nome: '',
        email: '',
        password: '',
        perfil: 'usuario',
        ativo: true,
      })
      setDialogPermissions({})
    }
    setUserDialogOpen(true)
  }

  const handleSaveUser = async () => {
    setLoading(true)
    try {
      const method = editingUserId ? 'PUT' : 'POST'
      const body = {
        ...(editingUserId ? { id: editingUserId } : {}),
        nome: userForm.nome.trim(),
        email: userForm.email.trim(),
        ...(userForm.password ? { password: userForm.password } : {}),
        perfil: userForm.perfil,
        ativo: userForm.ativo,
      }

      const headers = await getAuthHeaders()
      const res = await fetch('/api/usuarios', {
        method,
        headers,
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (json.success) {
        // Salvar permissões granulares se houver
        if (dialogPermissions && Object.keys(dialogPermissions).length > 0) {
          const permissaoPromises = Object.entries(dialogPermissions).map(async ([modulo, perm]) => {
            const permHeaders = await getAuthHeaders()
            await fetch('/api/permissoes', {
              method: 'POST',
              headers: { ...permHeaders, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                usuario_id: editingUserId || json.data?.id,
                modulo,
                visualizar: perm.visualizar,
                criar: perm.criar,
                editar: perm.editar,
                deletar: perm.excluir,
                exportar: perm.exportar,
              }),
            })
          })
          await Promise.all(permissaoPromises)
        }

        setUserDialogOpen(false)
        fetchUsers()
      } else {
        showSnackbar(json.error || 'Erro ao salvar usuário', 'error')
      }
    } catch (error) {
      console.error('Erro ao salvar usuário:', error)
      showSnackbar('Erro de conexão ao salvar usuário', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleUserActive = async (id: string, currentActive: boolean) => {
    try {
      const headers = await getAuthHeaders()
      const res = await fetch('/api/usuarios', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ id, ativo: !currentActive }),
      })
      const json = await res.json()
      if (json.success) {
        showSnackbar('Status do usuário atualizado!')
        fetchUsers()
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
    }
  }

  const handleDeleteUser = async (id: string) => {
    if (!confirm('Deseja realmente remover este usuário do sistema?')) return
    try {
      const headers = await getAuthHeaders()
      const res = await fetch(`/api/usuarios?id=${id}`, { method: 'DELETE', headers })
      const json = await res.json()
      if (json.success) {
        showSnackbar('Usuário excluído com sucesso.')
        fetchUsers()
      }
    } catch (error) {
      console.error('Erro ao excluir usuário:', error)
    }
  }

  const applyDialogPermissionPreset = (preset: 'admin' | 'leitor' | 'clear') => {
    const newPerms: Record<string, ModulePermission> = {}
    initialModules.forEach((m) => {
      let perms = { ...m }
      if (preset === 'admin') {
        perms = { ...m, visualizar: true, criar: true, editar: true, excluir: true, exportar: true }
      } else if (preset === 'leitor') {
        perms = { ...m, visualizar: true, criar: false, editar: false, excluir: false, exportar: false }
      } else {
        perms = { ...m, visualizar: false, criar: false, editar: false, excluir: false, exportar: false }
      }
      newPerms[m.id] = perms
    })
    setDialogPermissions(newPerms)
  }

  const handleTogglePermission = (moduleId: string, action: keyof Omit<ModulePermission, 'id' | 'nome' | 'descricao'>) => {
    setModules((prev) =>
      prev.map((m) => {
        if (m.id === moduleId) {
          return { ...m, [action]: !m[action] }
        }
        return m
      })
    )
  }

  const applyPermissionPreset = (preset: 'admin' | 'leitor' | 'clear') => {
    setModules((prev) =>
      prev.map((m) => {
        if (preset === 'admin') {
          return { ...m, visualizar: true, criar: true, editar: true, excluir: true, exportar: true }
        }
        if (preset === 'leitor') {
          return { ...m, visualizar: true, criar: false, editar: false, excluir: false, exportar: false }
        }
        return { ...m, visualizar: false, criar: false, editar: false, excluir: false, exportar: false }
      })
    )
  }

  const handleSavePermissions = async () => {
    if (!selectedUserForPerms) return
    try {
      const authHeaders = await getAuthHeaders()
      const permissaoPromises = Object.entries(modules).map(([modulo, perm]) => {
        return fetch('/api/permissoes', {
          method: 'POST',
          headers: { ...authHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            usuario_id: selectedUserForPerms,
            modulo: perm.id,
            visualizar: perm.visualizar,
            criar: perm.criar,
            editar: perm.editar,
            deletar: perm.excluir,
            exportar: perm.exportar,
          }),
        })
      })
      await Promise.all(permissaoPromises)
      setSelectedUserForPerms(null)
      showSnackbar('Permissões salvas com sucesso!')
    } catch (error) {
      console.error('Erro ao salvar permissões:', error)
      showSnackbar('Erro ao salvar permissões', 'error')
    }
  }

  const filteredUsers = users.filter((u) => {
    if (searchTerm && !u.nome.toLowerCase().includes(searchTerm.toLowerCase()) && !u.email.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false
    }
    if (selectedRoleFilter !== 'todos' && u.perfil !== selectedRoleFilter) {
      return false
    }
    return true
  })

  return (
    <AppShell
      title="Gestão de Usuários"
      subtitle="Cadastro de usuários e matriz de permissões por módulo"
      breadcrumbs={[{ label: 'Início', href: '/dashboard' }, { label: 'Gestão', href: '/acesso' }]}
    >
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={4000}
        onClose={() => setSnackbarOpen(false)}
        message={snackbarMessage}
      />

      <Grid container sx={{ py: 2 }}>
        <Grid item xs={12}>
          <Card>
            <CardContent sx={{ pb: 1 }}>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 2 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Buscar por nome ou e-mail"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ maxWidth: 400 }}
                />
                <FormControl fullWidth size="small">
                  <InputLabel>Perfil</InputLabel>
                  <Select
                    value={selectedRoleFilter}
                    label="Perfil"
                    onChange={(e) => setSelectedRoleFilter(e.target.value)}
                  >
                    <MenuItem value="todos">Todos</MenuItem>
                    <MenuItem value="admin_sistema">Admin Sistema</MenuItem>
                    <MenuItem value="admin_empresa">Admin Empresa</MenuItem>
                    <MenuItem value="usuario">Usuário</MenuItem>
                  </Select>
                </FormControl>
                <Button variant="contained" startIcon={<UserPlus />} size="large" onClick={() => handleOpenUserDialog()}>
                  Novo Usuário
                </Button>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Usuário</TableCell>
                      <TableCell>Perfil</TableCell>
                      <TableCell>Ativo</TableCell>
                      <TableCell align="center">Ações</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredUsers.length > 0 ? filteredUsers.map((user) => {
                      const roleInfo = roleLabels[user.perfil] || { label: user.perfil, color: 'default' }
                      const isSelected = selectedUserForPerms === user.id
                      return (
                        <TableRow key={user.id} hover sx={{ bgcolor: isSelected ? alpha(theme.palette.primary.main, 0.04) : 'inherit' }}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                              <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontWeight: 700, fontSize: '0.85rem' }}>{user.nome.charAt(0)}</Avatar>
                              <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{user.nome}</Typography>
                                <Typography variant="caption" color="text.secondary">{user.email}</Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip label={roleInfo.label} size="small" color={roleInfo.color} sx={{ fontWeight: 600, fontSize: '0.72rem' }} />
                          </TableCell>
                          <TableCell>
                            <Switch checked={user.ativo} size="small" onChange={() => handleToggleUserActive(user.id, user.ativo)} color="success" />
                          </TableCell>
                          <TableCell align="center">
                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                              <Button
                                size="small"
                                variant={isSelected ? 'contained' : 'outlined'}
                                onClick={() => setSelectedUserForPerms(user.id)}
                                sx={{ fontSize: '0.75rem', py: 0.5 }}
                              >
                                {isSelected ? 'Voltar' : 'Permissões'}
                              </Button>
                              <IconButton size="small" onClick={() => handleOpenUserDialog(user)}>
                                <Edit />
                              </IconButton>
                              <IconButton size="small" color="error" onClick={() => handleDeleteUser(user.id)}>
                                <Trash2 />
                              </IconButton>
                            </Box>
                          </TableCell>
                        </TableRow>
                      )
                    }) : (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                          <Typography color="text.secondary">Nenhum usuário encontrado.</Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Matriz de Permissões para usuário selecionado */}
        {selectedUserForPerms && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Matriz de Permissões
                  </Typography>
                  <Button variant="outlined" onClick={() => setSelectedUserForPerms(null)}>
                    Voltar à lista
                  </Button>
                </Box>
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>Predefinições:</Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Button size="small" variant="outlined" onClick={() => applyPermissionPreset('admin')}>Admin Total</Button>
                    <Button size="small" variant="outlined" onClick={() => applyPermissionPreset('leitor')}>Somente Leitura</Button>
                    <Button size="small" variant="contained" color="inherit" onClick={() => applyPermissionPreset('clear')}>Limpar</Button>
                    <Button size="small" variant="contained" onClick={handleSavePermissions} sx={{ ml: 1 }}>Salvar Matriz</Button>
                  </Box>
                </Box>
                <TableContainer sx={{ maxHeight: 400, overflow: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ minWidth: 260, fontWeight: 600 }}>Módulo</TableCell>
                        <TableCell align="center">Visualizar</TableCell>
                        <TableCell align="center">Criar</TableCell>
                        <TableCell align="center">Editar</TableCell>
                        <TableCell align="center">Excluir</TableCell>
                        <TableCell align="center">Exportar</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {initialModules.map((m) => (
                        <TableRow key={m.id} hover>
                          <TableCell>
                            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{m.nome}</Typography>
                            <Typography variant="caption" color="text.secondary">{m.descricao}</Typography>
                          </TableCell>
                          {[
                            'visualizar',
                            'criar',
                            'editar',
                            'excluir',
                            'exportar',
                          ].map((action) => (
                            <TableCell key={action} align="center">
                              <Checkbox
                                checked={(modules.find((mm) => mm.id === m.id) as any)?.[action] || false}
                                onChange={() => handleTogglePermission(m.id, action as keyof Omit<ModulePermission, 'id' | 'nome' | 'descricao'>)}
                                size="small"
                              />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Dialog de Cadastro/Edição de Usuário */}
        <Dialog open={userDialogOpen} onClose={() => setUserDialogOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle>
            {editingUserId ? 'Editar Usuário' : 'Novo Usuário'}
          </DialogTitle>
          <DialogContent sx={{ py: 2 }}>
            <form onSubmit={(e) => { e.preventDefault(); handleSaveUser() }}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Nome Completo *"
                    value={userForm.nome}
                    onChange={(e) => setUserForm({ ...userForm, nome: e.target.value })}
                    required
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    size="small"
                    label="E-mail *"
                    type="email"
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    required
                  />
                </Grid>
                {editingUserId ? null : (
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Senha"
                      type="password"
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    />
                  </Grid>
                )}
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Perfil *</InputLabel>
                    <Select
                      value={userForm.perfil}
                      label="Perfil"
                      onChange={(e) => setUserForm({ ...userForm, perfil: e.target.value })}
                      required
                    >
                      <MenuItem value="admin_sistema">Admin Sistema</MenuItem>
                      <MenuItem value="admin_empresa">Admin Empresa</MenuItem>
                      <MenuItem value="usuario">Usuário</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={<Switch checked={userForm.ativo} onChange={(e) => setUserForm({ ...userForm, ativo: e.target.checked })} color="success" />}
                    label="Usuário Ativo (Pode realizar login)"
                  />
                </Grid>

                {/* Matriz de Permissões Granulares */}
                <Box sx={{ mt: 2, borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.secondary' }}>Permissões por Módulo</Typography>
                  <Box sx={{ mb: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, mr: 0.5 }}>Predefinições:</Typography>
                    <Button size="small" variant="outlined" onClick={() => applyDialogPermissionPreset('admin')}>Admin Total</Button>
                    <Button size="small" variant="outlined" onClick={() => applyDialogPermissionPreset('leitor')}>Somente Leitura</Button>
                    <Button size="small" variant="contained" color="inherit" onClick={() => applyDialogPermissionPreset('clear')}>Limpar</Button>
                  </Box>
                  <TableContainer sx={{ maxHeight: 300, overflow: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ width: 200, fontWeight: 600 }}>Módulo</TableCell>
                          <TableCell sx={{ width: 80, align: 'center' }}>Visualizar</TableCell>
                          <TableCell sx={{ width: 80, align: 'center' }}>Criar</TableCell>
                          <TableCell sx={{ width: 80, align: 'center' }}>Editar</TableCell>
                          <TableCell sx={{ width: 80, align: 'center' }}>Excluir</TableCell>
                          <TableCell sx={{ width: 80, align: 'center' }}>Exportar</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {Object.entries(dialogPermissions).map(([modulo, perm]) => (
                          <TableRow key={modulo} hover>
                            <TableCell>
                              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{perm.nome || modulo}</Typography>
                            </TableCell>
                            {[
                              'visualizar',
                              'criar',
                              'editar',
                              'excluir',
                              'exportar',
                            ].map((action) => (
                              <TableCell key={action} align="center">
                                <Checkbox
                                  checked={perm[action as keyof ModulePermission] as boolean}
                                  onChange={() => {
                                    setDialogPermissions((prev) => ({
                                      ...prev,
                                      [modulo]: { ...prev[modulo], [action]: !prev[modulo][action as keyof ModulePermission] },
                                    }))
                                  }}
                                  size="small"
                                />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              </Grid>
            </form>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setUserDialogOpen(false)}>Cancelar</Button>
            <Button variant="contained" onClick={handleSaveUser} disabled={loading}>
              {editingUserId ? 'Salvar Alterações' : 'Criar Usuário'}
            </Button>
          </DialogActions>
        </Dialog>
      </Grid>
    </AppShell>
  )
}
