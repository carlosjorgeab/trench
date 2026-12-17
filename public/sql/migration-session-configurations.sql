-- ============================================================
-- TRENCH: Migration para configurações de sessão
-- - session_timeout: tempo de expiração da sessão em minutos
-- - disable_multi_login: habilita/desabilita sessão única por usuário
-- ============================================================

-- 1) Garantir que a tabela exista
CREATE TABLE IF NOT EXISTS public.configuracoes_sistema (
  id SERIAL PRIMARY KEY,
  chave VARCHAR(100) NOT NULL UNIQUE,
  valor TEXT NOT NULL,
  descricao TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 2) Adicionar colunas específicas (se não existirem em tabelas já criadas)
ALTER TABLE public.configuracoes_sistema
  ADD COLUMN IF NOT EXISTS session_timeout INTEGER DEFAULT 30;

ALTER TABLE public.configuracoes_sistema
  ADD COLUMN IF NOT EXISTS disable_multi_login BOOLEAN DEFAULT false;

-- 3) Inserir configurações padrão (se não existirem)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.configuracoes_sistema WHERE chave = 'session_timeout') THEN
    INSERT INTO public.configuracoes_sistema (chave, valor, descricao)
    VALUES ('session_timeout', '30', 'Tempo limite de inatividade em minutos (logout automático)');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.configuracoes_sistema WHERE chave = 'disable_multi_login') THEN
    INSERT INTO public.configuracoes_sistema (chave, valor, descricao)
    VALUES ('disable_multi_login', 'false', 'Se true, apenas uma sessão ativa por usuário');
  END IF;
END $$;
