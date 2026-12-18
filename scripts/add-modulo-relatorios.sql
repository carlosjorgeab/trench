-- ============================================================
-- Adicionar módulo "Relatórios" ao catálogo de módulos
-- e conceder permissões aos usuários existentes
-- Execute este script no SQL Editor do Supabase
-- ============================================================

-- 1. Inserir o módulo "Relatórios Financeiros" na tabela modulos
INSERT INTO modulos (nome, slug, descricao, icone, ativo) VALUES
    ('Relatórios Financeiros', 'relatorios', 'Relatórios gerenciais: contas a pagar/receber, fluxo de caixa e DRE', 'FileText', true)
ON CONFLICT (slug) DO NOTHING;

-- 2. Conceder permissões do módulo 'relatorios' a todos os usuários existentes
--    Uma linha por usuário (única combinação usuario_id + modulo)
INSERT INTO permissoes (usuario_id, modulo, visualizar, criar, editar, deletar, exportar, created_at, updated_at)
SELECT
    u.id,
    'relatorios',
    true,  -- visualizar
    false, -- criar
    false, -- editar
    false, -- deletar
    false, -- exportar
    NOW(),
    NOW()
FROM usuarios u
WHERE u.ativo = true
ON CONFLICT (usuario_id, modulo) DO NOTHING;

-- 3. Para usuários admin_sistema, conceder também criar/editar/exportar
--    (ajuste conforme sua política de permissões)
UPDATE permissoes
SET
    visualizar = true,
    criar = true,
    editar = false,
    deletar = false,
    exportar = true,
    updated_at = NOW()
WHERE modulo = 'relatorios'
  AND usuario_id IN (
      SELECT id FROM usuarios WHERE perfil = 'admin_sistema' AND ativo = true
  );

-- 4. Verificação: listar módulos cadastrados
SELECT id, nome, slug, ativo FROM modulos ORDER BY id;

-- 5. Verificação: listar permissões do módulo relatorios
SELECT
    p.id,
    u.email,
    p.modulo,
    p.visualizar,
    p.criar,
    p.editar,
    p.deletar,
    p.exportar
FROM permissoes p
JOIN usuarios u ON u.id = p.usuario_id
WHERE p.modulo = 'relatorios'
ORDER BY u.email;
