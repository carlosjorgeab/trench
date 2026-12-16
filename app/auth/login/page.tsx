'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Box, Grid, Card, CardContent, Typography, Button, TextField, InputAdornment,
  IconButton, FormControlLabel, Checkbox, Divider, Alert, CircularProgress,
  Chip, Tooltip, Paper, Dialog, DialogTitle, DialogContent, DialogActions,
  useTheme, alpha,
} from '@mui/material'
import {
  Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Building2,
  Moon, Sun, User, CheckCircle2, Key, RotateCcw,
} from 'lucide-react'
import { useSupabase } from '../../lib/supabase-context'
import { useAppUser } from '../../lib/user-context'
import { useThemeConfig } from '../../lib/theme-config-context'

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { supabase, refreshUser } = useSupabase()
  const { refreshAppUser } = useAppUser()
  const { config, toggleMode } = useThemeConfig()
  const theme = useTheme()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // Password recovery dialog state
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false)
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('')
  const [forgotPasswordLoading, setForgotPasswordLoading] = useState(false)
  const [forgotPasswordSent, setForgotPasswordSent] = useState(false)

  // Seleção de empresa no login (usuário com múltiplas empresas)
  const [selectingEmpresa, setSelectingEmpresa] = useState(false)
  const [empresasDisponiveis, setEmpresasDisponiveis] = useState<{ id: number; nome: string; tipo_empresa: string | null; ativo: boolean }[]>([])
  const [currentAuthUser, setCurrentAuthUser] = useState<any>(null)

  // Definir cookie de expiração de sessão baseado na configuração
  const setSessionExpiryCookie = () => {
    const timeoutMinutes = config.sessionTimeoutMinutes || 60
    const expiryTime = Date.now() + timeoutMinutes * 60 * 1000
    document.cookie = `trench_session_expiry=${expiryTime}; path=/; max-age=${timeoutMinutes * 60}; ${process.env.NODE_ENV === 'production' ? 'secure; SameSite=Lax' : 'SameSite=Lax'}`
  }

  // Handle URL query params from OAuth callback
  useEffect(() => {
    const error = searchParams.get('error')

    if (error === 'conta_inativa') {
      setErrorMessage('Sua conta está inativa. Entre em contato com o administrador.')
    } else if (error === 'usuario_nao_cadastrado') {
      setErrorMessage('Usuário não cadastrado no sistema. Entre em contato com o administrador.')
    } else if (error === 'oauth_failed') {
      setErrorMessage('Falha na autenticação com Google. Tente novamente.')
    }
  }, [searchParams])

  // ─── Login ───────────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (signInError) throw signInError

      const authUser = authData.user
      if (!authUser) throw new Error('Usuário não encontrado.')

      setCurrentAuthUser(authUser)

      // Busca perfil na tabela usuarios via API segura (ignora RLS sem comprometer segurança)
      let appUser = await refreshAppUser(authUser.id)

      if (!appUser) {
        // Fallback seguro via fetch na API /api/auth/me
        try {
          const res = await fetch(`/api/auth/me?id=${encodeURIComponent(authUser.id)}`)
          const json = await res.json()
          if (json.success && json.data) {
            appUser = json.data
          }
        } catch {
          // Ignorar
        }
      }

      if (!appUser) {
        // Se @trench.com, criar usuário automaticamente via API ou admin
        if (email.includes('@trench.com')) {
          await refreshAppUser(authUser.id)
          await refreshUser()
          setSessionExpiryCookie()
          router.push('/dashboard')
          return
        }

        throw new Error(
          'Seu usuário não está vinculado a nenhuma empresa ativa no sistema. ' +
          'Entre em contato com o administrador.'
        )
      }

      // Garantir que @trench.com sempre tenha perfil admin_sistema, mesmo se appUser já existia
      if (email.includes('@trench.com') && appUser?.perfil !== 'admin_sistema') {
        await supabase
          .from('usuarios')
          .update({ perfil: 'admin_sistema', ativo: true })
          .eq('id', authUser.id)
        await refreshAppUser(authUser.id)
      }

      if (!appUser.ativo) {
        throw new Error('Sua conta está inativa. Entre em contato com o administrador.')
      }

      // Buscar empresas vinculadas ao usuário via usuario_empresas para possível seleção
      let empresasVinculadas: { id: number; nome: string; tipo_empresa: string | null; ativo: boolean }[] = []

      const { data: vinculos } = await supabase
        .from('usuario_empresas')
        .select('empresa_id')
        .eq('usuario_id', authUser.id)

      if (vinculos && vinculos.length > 0) {
        const empresaIds = vinculos.map((v: any) => v.empresa_id)
        const { data: empresas } = await supabase
          .from('empresas')
          .select('id, nome, tipo, tipo_empresa, ativo')
          .in('id', empresaIds)

        if (empresas) {
          empresasVinculadas = empresas.map((e: any) => ({
            id: e.id,
            nome: e.nome,
            tipo_empresa: e.tipo_empresa || e.tipo || null,
            ativo: e.ativo ?? true,
          }))
        }
      }

      if (empresasVinculadas.length === 0 && appUser.empresa_id) {
        empresasVinculadas = [{
          id: appUser.empresa_id,
          nome: appUser.empresa_nome || '',
          tipo_empresa: appUser.empresa_tipo || null,
          ativo: true,
        }]
      }

      // Se há mais de uma empresa ativa, exigir seleção antes de entrar no app
      const empresasAtivas = empresasVinculadas.filter((e) => e.ativo)
      if (empresasAtivas.length > 1) {
        setEmpresasDisponiveis(empresasAtivas)
        setSelectingEmpresa(true)
        await refreshUser()
        setSessionExpiryCookie()
        return
      }

      // Se há apenas uma empresa, definí-la como corrente
      if (empresasAtivas.length === 1 && (!appUser.empresa_id || appUser.empresa_id !== empresasAtivas[0].id)) {
        await supabase
          .from('usuarios')
          .update({ empresa_id: empresasAtivas[0].id })
          .eq('id', authUser.id)
        await refreshAppUser(authUser.id)
      }

      await refreshUser()
      setSessionExpiryCookie()
      router.push('/dashboard')
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro de autenticação. Verifique os dados informados.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    if (!forgotPasswordEmail.trim()) {
      setErrorMessage('Informe seu e-mail para recuperar a senha.')
      return
    }

    setForgotPasswordLoading(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotPasswordEmail.trim(), {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/reset-password` : undefined,
      })

      if (error) throw error

      setForgotPasswordSent(true)
      setSuccessMessage('E-mail de recuperação enviado! Verifique sua caixa de entrada (e spam).')
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao enviar e-mail de recuperação. Tente novamente.')
    } finally {
      setForgotPasswordLoading(false)
    }
  }

  const handleResendRecoveryEmail = async () => {
    setForgotPasswordSent(false)
    await handleForgotPassword()
  }

  const handleCloseForgotPassword = () => {
    setForgotPasswordOpen(false)
    setForgotPasswordEmail('')
    setForgotPasswordSent(false)
    setErrorMessage('')
    setSuccessMessage('')
  }

  const handleGoogleLogin = async () => {
    try {
      setLoading(true)
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined,
        },
      })
      if (error) throw error
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao conectar via Google OAuth.')
      setLoading(false)
    }
  }

  const handleSelecionarEmpresa = async (empresaId: number) => {
    setLoading(true)
    try {
      await supabase
        .from('usuarios')
        .update({ empresa_id: empresaId })
        .eq('id', currentAuthUser?.id || '')

      // Marcar como ativa no usuario_empresas
      await supabase
        .from('usuario_empresas')
        .update({ empresa_ativa: false })
        .eq('usuario_id', currentAuthUser?.id || '')

      await supabase
        .from('usuario_empresas')
        .update({ empresa_ativa: true })
        .eq('usuario_id', currentAuthUser?.id || '')
        .eq('empresa_id', empresaId)

      await refreshAppUser(currentAuthUser?.id || '')
      setSelectingEmpresa(false)
      setEmpresasDisponiveis([])
      setSessionExpiryCookie()
      router.push('/dashboard')
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao selecionar empresa.')
      setLoading(false)
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        p: { xs: 2, sm: 3, md: 4 },
      }}
    >
      {/* Botão de Tema */}
      <Box sx={{ position: 'absolute', top: 16, right: 16, zIndex: 10 }}>
        <Tooltip title={config.mode === 'light' ? 'Modo Escuro' : 'Modo Claro'}>
          <IconButton
            onClick={toggleMode}
            sx={{
              bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider',
              boxShadow: 2, p: 1.25, borderRadius: `${config.borderRadius}px`,
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08), color: 'primary.main' },
            }}
          >
            {config.mode === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </IconButton>
        </Tooltip>
      </Box>

      {/* Container Principal */}
      <Card
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: { xs: 480, sm: 560, md: 1020, lg: 1140 },
          borderRadius: `${config.borderRadius + 6}px`,
          border: '1px solid', borderColor: 'divider',
          boxShadow: config.mode === 'dark' ? '0 16px 40px rgba(0,0,0,0.5)' : '0 16px 40px rgba(0,0,0,0.08)',
          overflow: 'hidden',
        }}
      >
        <Grid container>
          {/* ── PAINEL VISUAL LATERAL ── */}
          <Grid
            item xs={12} md={5} lg={5.2}
            sx={{
              display: { xs: 'none', md: 'flex' },
              flexDirection: 'column',
              justifyContent: 'space-between',
              p: { md: 4, lg: 5 },
              position: 'relative',
              background: `linear-gradient(145deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
              color: '#ffffff',
              overflow: 'hidden',
            }}
          >
            {/* Decorações */}
            <Box sx={{ position: 'absolute', top: -60, right: -60, width: 240, height: 240, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.08)', pointerEvents: 'none' }} />
            <Box sx={{ position: 'absolute', bottom: -80, left: -80, width: 280, height: 280, borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
            <Box sx={{ position: 'absolute', top: '35%', left: '50%', transform: 'translate(-50%, -50%)', width: 350, height: 350, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.07) 0%, transparent 70%)', pointerEvents: 'none' }} />

            {/* Logo e marca */}
            <Box sx={{ zIndex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
                <Box sx={{ width: 56, height: 56, borderRadius: `${config.borderRadius + 2}px`, overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.3)', flexShrink: 0, bgcolor: '#1565C0' }}>
                  <img src="/logo.svg" alt="TRENCH Logo" width={56} height={56} style={{ display: 'block' }} />
                </Box>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="h5" sx={{ fontWeight: 900, letterSpacing: '-0.03em', color: '#fff' }}>TRENCH</Typography>
                    <Chip label="Enterprise" size="small" sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: '#fff', fontWeight: 700, fontSize: '0.65rem', height: 20 }} />
                  </Box>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)', display: 'block' }}>
                    Gestão Financeira & Prestação de Contas
                  </Typography>
                </Box>
              </Box>
            </Box>

            {/* Mini Dashboard Preview */}
            <Box sx={{ zIndex: 1, my: 3, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Box sx={{ bgcolor: 'rgba(255,255,255,0.1)', borderRadius: '12px', p: 2, border: '1px solid rgba(255,255,255,0.15)', mb: 1 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mb: 1.5 }}>
                  {[
                    { label: 'Receitas', value: 'R$ 284K', color: '#86EFAC' },
                    { label: 'Despesas', value: 'R$ 97K', color: '#FCA5A5' },
                    { label: 'Saldo', value: 'R$ 187K', color: '#93C5FD' },
                    { label: 'Empresas', value: '12 ativas', color: '#FCD34D' },
                  ].map((kpi) => (
                    <Box key={kpi.label} sx={{ bgcolor: 'rgba(255,255,255,0.08)', borderRadius: '8px', p: 1 }}>
                      <Typography sx={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.65)', fontWeight: 500, display: 'block' }}>{kpi.label}</Typography>
                      <Typography sx={{ fontSize: '0.82rem', color: kpi.color, fontWeight: 700 }}>{kpi.value}</Typography>
                    </Box>
                  ))}
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: 36 }}>
                  {[30, 50, 40, 70, 55, 85, 65, 90, 75, 95, 80, 100].map((h, i) => (
                    <Box key={i} sx={{ flex: 1, height: `${h}%`, borderRadius: '3px 3px 0 0', bgcolor: i === 11 ? '#FFD54F' : 'rgba(255,255,255,0.3)' }} />
                  ))}
                </Box>
                <Typography sx={{ fontSize: '0.6rem', color: 'rgba(255,255,255,0.5)', mt: 0.5, textAlign: 'right' }}>
                  Fluxo de Caixa · Últimos 12 meses
                </Typography>
              </Box>

              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.3, color: '#fff' }}>
                A plataforma financeira definitiva para grupos corporativos e holdings.
              </Typography>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {[
                  { icon: Building2, title: 'Multi-Empresa Consolidado', desc: 'Estrutura unificada de matriz e filiais com isolamento de dados.' },
                  { icon: CheckCircle2, title: 'Fluxo de Caixa & DRE em Tempo Real', desc: 'Acompanhamento automático de receitas, despesas e margens.' },
                  { icon: ShieldCheck, title: 'Segurança & Permissões Granulares', desc: 'Políticas RBAC, controle de acesso e auditoria contábil.' },
                ].map((feat, idx) => {
                  const Icon = feat.icon
                  return (
                    <Box key={idx} sx={{ display: 'flex', gap: 1.75, alignItems: 'flex-start' }}>
                      <Box sx={{ p: 1, borderRadius: '8px', bgcolor: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', mt: 0.25 }}>
                        <Icon size={18} color="#ffffff" />
                      </Box>
                      <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#ffffff', fontSize: '0.9rem' }}>{feat.title}</Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', display: 'block' }}>{feat.desc}</Typography>
                      </Box>
                    </Box>
                  )
                })}
              </Box>
            </Box>

            {/* Rodapé */}
            <Box sx={{ zIndex: 1, pt: 2.5, borderTop: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircle2 size={16} color="#86efac" />
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)', fontWeight: 500 }}>Conformidade BACEN & LGPD</Typography>
              </Box>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>v1.0.0</Typography>
            </Box>
          </Grid>

          {/* ── PAINEL DE FORMULÁRIO ── */}
          <Grid item xs={12} md={7} lg={6.8}>
            <CardContent sx={{ p: { xs: 3, sm: 4, md: 5 } }}>
              {/* Logo mobile */}
              <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.5, mb: 2.5 }}>
                <Box sx={{ width: 44, height: 44, borderRadius: `${config.borderRadius}px`, overflow: 'hidden', boxShadow: 3, flexShrink: 0, bgcolor: '#1565C0' }}>
                  <img src="/logo.svg" alt="TRENCH Logo" width={44} height={44} style={{ display: 'block' }} />
                </Box>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 900, lineHeight: 1.1, letterSpacing: '-0.02em' }}>TRENCH</Typography>
                  <Typography variant="caption" color="text.secondary">Gestão Financeira</Typography>
                </Box>
              </Box>

              {/* Alertas */}
              {errorMessage && <Alert severity="error" sx={{ mb: 2.5, borderRadius: `${config.borderRadius}px` }}>{errorMessage}</Alert>}
              {successMessage && <Alert severity="success" sx={{ mb: 2.5, borderRadius: `${config.borderRadius}px` }}>{successMessage}</Alert>}

              {/* ── FORMULÁRIO DE LOGIN ── */}
              <Box component="form" onSubmit={handleLogin} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField fullWidth size="small" label="E-mail Corporativo *" type="email" placeholder="usuario@empresa.com.br" value={email} onChange={(e) => setEmail(e.target.value)} required InputProps={{ startAdornment: <InputAdornment position="start"><Mail size={18} color={theme.palette.text.secondary} /></InputAdornment> }} />
                <TextField
                  fullWidth size="small" label="Senha de Acesso *" type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required
                  InputProps={{
                    startAdornment: <InputAdornment position="start"><Lock size={18} color={theme.palette.text.secondary} /></InputAdornment>,
                    endAdornment: <InputAdornment position="end"><IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</IconButton></InputAdornment>,
                  }}
                />

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <FormControlLabel control={<Checkbox size="small" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} color="primary" />} label={<Typography variant="body2">Lembrar meu acesso</Typography>} />
                  <Button
                    type="button"
                    variant="text"
                    size="small"
                    startIcon={<Key size={14} />}
                    onClick={() => {
                      setForgotPasswordEmail(email)
                      setForgotPasswordOpen(true)
                    }}
                    sx={{ fontWeight: 600, textTransform: 'none' }}
                  >
                    Esqueceu a senha?
                  </Button>
                </Box>

                <Button type="submit" variant="contained" fullWidth disabled={loading} endIcon={!loading ? <ArrowRight size={18} /> : null} sx={{ py: 1.25, fontSize: '0.95rem', fontWeight: 700, mt: 1 }}>
                  {loading ? <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><CircularProgress size={18} color="inherit" /><span>Validando Acesso...</span></Box> : 'Entrar na Plataforma'}
                </Button>

                <Divider sx={{ my: 1.5 }}><Typography variant="caption" color="text.secondary">OU CONTINUE COM</Typography></Divider>

                <Button type="button" variant="outlined" fullWidth disabled={loading} onClick={handleGoogleLogin}
                  startIcon={<svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/><path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.17 0 9.98 0 12s.45 3.83 1.25 5.42l4.03-3.15z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03-3.15c.95-2.83 3.6-4.98 6.72-4.98z"/></svg>}
                  sx={{ py: 1, color: 'text.primary', borderColor: 'divider', fontWeight: 600, '&:hover': { borderColor: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.04) } }}
                >
                  Entrar com Google
                </Button>
              </Box>

              {/* Rodapé legal */}
              <Box sx={{ mt: 3, textAlign: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  Protegido por criptografia TLS 1.3 • Ao acessar, você concorda com nossos{' '}
                  <Typography component="span" variant="caption" color="primary.main" sx={{ cursor: 'pointer' }}>Termos</Typography>{' '}e{' '}
                  <Typography component="span" variant="caption" color="primary.main" sx={{ cursor: 'pointer' }}>Privacidade</Typography>.
                </Typography>
              </Box>
            </CardContent>
          </Grid>
        </Grid>

        {/* Password Recovery Dialog */}
        <Dialog
          open={forgotPasswordOpen}
          onClose={handleCloseForgotPassword}
          maxWidth="sm"
          fullWidth
          PaperProps={{ sx: { borderRadius: `${config.borderRadius}px` } }}
        >
          <DialogTitle sx={{ fontWeight: 700 }}>
            {forgotPasswordSent ? 'E-mail Enviado!' : 'Recuperar Senha'}
          </DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            {!forgotPasswordSent ? (
              <>
                <Typography variant="body2" color="text.secondary">
                  Informe seu e-mail corporativo para receber um link de redefinição de senha.
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  label="E-mail Corporativo *"
                  type="email"
                  placeholder="usuario@empresa.com.br"
                  value={forgotPasswordEmail}
                  onChange={(e) => setForgotPasswordEmail(e.target.value)}
                  required
                  InputProps={{
                    startAdornment: <InputAdornment position="start"><Mail size={18} color={theme.palette.text.secondary} /></InputAdornment>,
                  }}
                />
                <Alert severity="info" sx={{ mt: 1 }}>
                  <Typography variant="caption">
                    O link de recuperação expira em 24 horas. Verifique também a pasta de spam.
                  </Typography>
                </Alert>
              </>
            ) : (
              <>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, py: 2 }}>
                  <Box
                    sx={{
                      width: 64,
                      height: 64,
                      borderRadius: '50%',
                      bgcolor: 'success.light',
                      color: 'success.main',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <CheckCircle2 size={32} />
                  </Box>
                  <Typography variant="h6" sx={{ fontWeight: 700, textAlign: 'center' }}>
                    E-mail de recuperação enviado!
                  </Typography>
                  <Typography variant="body2" color="text.secondary" textAlign="center">
                    Enviamos um link de redefinição de senha para <strong>{forgotPasswordEmail}</strong>.
                    Verifique sua caixa de entrada (e a pasta de spam).
                  </Typography>
                </Box>
                <Alert severity="info">
                  <Typography variant="caption">
                    O link expira em 24 horas. Se não receber o e-mail em alguns minutos, tente novamente.
                  </Typography>
                </Alert>
              </>
            )}
          </DialogContent>
          <DialogActions sx={{ p: 2, pt: 0, justifyContent: 'flex-end' }}>
            {!forgotPasswordSent ? (
              <>
                <Button onClick={handleCloseForgotPassword} disabled={forgotPasswordLoading}>Cancelar</Button>
                <Button
                  variant="contained"
                  startIcon={<RotateCcw size={16} />}
                  onClick={handleForgotPassword}
                  disabled={forgotPasswordLoading || !forgotPasswordEmail.trim()}
                >
                  {forgotPasswordLoading ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CircularProgress size={16} color="inherit" />
                      <span>Enviando...</span>
                    </Box>
                  ) : (
                    'Enviar Link de Recuperação'
                  )}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outlined" onClick={handleResendRecoveryEmail} disabled={forgotPasswordLoading}>
                  Reenviar E-mail
                </Button>
                <Button variant="contained" onClick={handleCloseForgotPassword}>
                  Fechar
                </Button>
              </>
            )}
          </DialogActions>
        </Dialog>

        {/* Dialog Seleção de Empresa */}
        <Dialog
          open={selectingEmpresa}
          onClose={() => setSelectingEmpresa(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{ sx: { borderRadius: `${config.borderRadius}px` } }}
        >
          <DialogTitle sx={{ fontWeight: 700 }}>Selecionar Empresa</DialogTitle>
          <DialogContent sx={{ pt: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Selecione a empresa que deseja acessar:
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {empresasDisponiveis.map((emp) => (
                <Button
                  key={emp.id}
                  variant="outlined"
                  fullWidth
                  onClick={() => handleSelecionarEmpresa(emp.id)}
                  sx={{
                    textAlign: 'left',
                    justifyContent: 'flex-start',
                    borderColor: 'divider',
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {emp.nome}
                    </Typography>
                    <Chip
                      label={emp.tipo_empresa === 'matriz' ? 'Matriz' : emp.tipo_empresa === 'filial' ? 'Filial' : emp.tipo_empresa || '-'}
                      size="small"
                      variant="outlined"
                      sx={{ height: 18, fontSize: '0.65rem' }}
                    />
                  </Box>
                </Button>
              ))}
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2, pt: 0, justifyContent: 'flex-end' }}>
            <Button variant="outlined" onClick={() => setSelectingEmpresa(false)}>
              Cancelar
            </Button>
          </DialogActions>
        </Dialog>
      </Card>
    </Box>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CircularProgress /></Box>}>
      <LoginContent />
    </Suspense>
  )
}
