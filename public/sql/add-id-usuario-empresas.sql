-- ============================================================
-- TRENCH: criar SOMENTE a coluna id na tabela usuario_empresas
-- Execute no Supabase Dashboard > SQL Editor
-- Idempotente: seguro correr varias vezes.
-- ============================================================

-- 1) Se a tabela nao existir, cria minima (apenas a coluna id)
CREATE TABLE IF NOT EXISTS public.usuario_empresas (
    id SERIAL PRIMARY KEY
);

-- 2) Se a tabela existir sem a coluna id, adiciona id SERIAL
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'usuario_empresas'
          AND column_name = 'id'
    ) THEN
        ALTER TABLE public.usuario_empresas ADD COLUMN id SERIAL;
        RAISE NOTICE 'Coluna id adicionada em usuario_empresas.';
    ELSE
        RAISE NOTICE 'Coluna id ja existe em usuario_empresas.';
    END IF;
END $$;

-- 3) Garantir que id seja a chave primaria (somente se ainda nao houver PK)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_schema = 'public'
          AND table_name = 'usuario_empresas'
          AND constraint_type = 'PRIMARY KEY'
    ) THEN
        ALTER TABLE public.usuario_empresas ADD PRIMARY KEY (id);
        RAISE NOTICE 'Chave primaria (id) definida em usuario_empresas.';
    ELSE
        RAISE NOTICE 'Chave primaria ja existente em usuario_empresas.';
    END IF;
END $$;