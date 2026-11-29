'use client'

import { ReactNode } from 'react'
import { Box, Button, Paper, Typography } from '@mui/material'
import { ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { usePermissions } from '../lib/permissions-context'

interface ModuleGuardProps {
  modulo: string
  acao?: 'visualizar' | 'criar' | 'editar' | 'deletar' | 'exportar'
  children: ReactNode
}

export function ModuleGuard({ modulo, acao = 'visualizar', children }: ModuleGuardProps) {
  const { can, loading } = usePermissions()

  if (loading) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">Validando permissões...</Typography>
      </Box>
    )
  }

  if (!can(modulo, acao)) {
    return (
      <Box sx={{ p: 3 }}>
        <Paper elevation={0} sx={{ p: 4, border: '1px solid', borderColor: 'warning.main', textAlign: 'center' }}>
          <ShieldAlert size={42} style={{ marginBottom: 12 }} />
          <Typography variant="h6" sx={{ mb: 1 }}>Acesso não autorizado</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Seu perfil não possui permissão para acessar este módulo.
          </Typography>
          <Button component={Link} href="/dashboard" variant="contained">Voltar ao dashboard</Button>
        </Paper>
      </Box>
    )
  }

  return <>{children}</>
}
