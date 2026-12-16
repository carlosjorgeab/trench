-- ============================================================
-- TRENCH - Migration: Padronizar perfis e nome da tabela de vinculo
-- Execute no Supabase Dashboard > SQL Editor
-- ============================================================

-- 1) Perfis: somente 3 valores validos (admin_sistema, admin_empresa, usuario)
ALTER TABLE public.usuarios
  DROP CONSTRAINT IF EXISTS usuarios_perfil_check;
ALTER TABLE public.usuarios
  ADD CONSTRAINT usuarios_perfil_check
  CHECK (perfil IN ('admin_sistema', 'admin_empresa', 'usuario'));

-- 2) Nome correto da tabela de vinculo usuario x empresa: usuario_empresas
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'usuarios_empresas'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'usuario_empresas'
  ) THEN
    ALTER TABLE public.usuarios_empresas RENAME TO usuario_empresas;
  END IF;
END $$;

-- 3) Garantir que usuario_empresas exista com a coluna empresa_ativa
CREATE TABLE IF NOT EXISTS public.usuario_empresas (
    id SERIAL PRIMARY KEY,
    usuario_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    empresa_id INTEGER REFERENCES public.empresas(id) ON DELETE CASCADE,
    empresa_ativa BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(usuario_id, empresa_id)
);