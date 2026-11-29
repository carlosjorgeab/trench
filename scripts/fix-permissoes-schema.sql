-- Padronização da tabela permissoes para o PRD (visualizar, criar, editar, deletar, exportar)
-- Execute no SQL Editor do Supabase.

ALTER TABLE permissoes ADD COLUMN IF NOT EXISTS visualizar BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE permissoes ADD COLUMN IF NOT EXISTS criar BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE permissoes ADD COLUMN IF NOT EXISTS editar BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE permissoes ADD COLUMN IF NOT EXISTS deletar BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE permissoes ADD COLUMN IF NOT EXISTS exportar BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE permissoes ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE permissoes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'permissoes' AND column_name = 'alterar'
  ) THEN
    UPDATE permissoes SET editar = COALESCE(editar, alterar, false) WHERE editar IS NOT TRUE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS permissoes_usuario_modulo_uidx
  ON permissoes(usuario_id, modulo);

CREATE OR REPLACE FUNCTION set_permissoes_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_permissoes_updated_at ON permissoes;
CREATE TRIGGER trg_permissoes_updated_at
BEFORE UPDATE ON permissoes
FOR EACH ROW EXECUTE FUNCTION set_permissoes_updated_at();
