-- ============================================================
-- TRENCH: Migration para gerenciamento de sessão
-- - Tempo de expiração por inatividade (inactivity timeout)
-- - Sessão única por usuário (single session)
-- Execute no Supabase Dashboard > SQL Editor
-- ============================================================

-- 1) Colunas de sessão na tabela usuarios
ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS current_session_id TEXT,
  ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMP DEFAULT NOW();

-- Índice para consulta de sessão ativa
CREATE INDEX IF NOT EXISTS idx_usuarios_current_session
  ON public.usuarios(current_session_id);

-- 2) Tabela de configurações do sistema (para session_timeout e disable_multi_login)
CREATE TABLE IF NOT EXISTS public.configuracoes_sistema (
    id SERIAL PRIMARY KEY,
    chave VARCHAR(100) NOT NULL UNIQUE,
    valor TEXT NOT NULL,
    descricao TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Inserir configurações padrão
INSERT INTO public.configuracoes_sistema (chave, valor, descricao) VALUES
  ('session_timeout', '30', 'Tempo limite de inatividade em minutos (logout automático)'),
  ('disable_multi_login', 'false', 'Se true, apenas uma sessão ativa por usuário')
ON CONFLICT (chave) DO NOTHING;

-- 3) RLS para configuracoes_sistema
ALTER TABLE public.configuracoes_sistema ENABLE ROW LEVEL SECURITY;

CREATE POLICY "configuracoes_sistema_select_authenticated" ON public.configuracoes_sistema
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "configuracoes_sistema_admin_sistema" ON public.configuracoes_sistema
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = auth.uid() AND u.perfil = 'admin_sistema'
    )
  );
