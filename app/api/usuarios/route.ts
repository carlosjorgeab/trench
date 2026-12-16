import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { autorizarRequisicao, Modulo, type ResultadoAutorizacao } from '@/lib/api-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

const MODULO_ACESSO: Modulo = 'acesso'

async function autorizar(request: NextRequest, acao: 'visualizar' | 'criar' | 'editar' | 'deletar'): Promise<ResultadoAutorizacao> {
  return await autorizarRequisicao(request, { modulo: MODULO_ACESSO, acao })
}

function responderSeNaoAutenticado(auth: ResultadoAutorizacao): NextResponse | null {
  if ('resposta' in auth && auth.resposta) return auth.resposta
  if (!auth.autorizado) {
    return NextResponse.json({ success: false, error: 'Não autorizado.' }, { status: 403 })
  }
  return null
}

export async function GET(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'visualizar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    let empresa_id = searchParams.get('empresa_id')

    // Se não for admin do sistema, forçar a empresa do usuário logado
    if (!auth.isSystemAdmin) {
      empresa_id = auth.empresaId?.toString() || null
    }

    let query = supabase
      .from('usuarios')
      .select('*')

    if (id) query = (query as any).eq('id', id)
    if (empresa_id) query = (query as any).eq('empresa_id', parseInt(empresa_id))

    const { data, error } = await (query as any).order('created_at', { ascending: false })
    if (error) throw error

    // Join manual com empresas (nao depende de deteccao automatica de FK)
    const empresaIds = Array.from(new Set((data || []).map((u: any) => u.empresa_id).filter(Boolean)))
    let empresasMap: Record<number, string> = {}
    if (empresaIds.length > 0) {
      const { data: empresas, error: empError } = await supabase
        .from('empresas')
        .select('id, nome')
        .in('id', empresaIds as number[])
      if (empError) throw empError
      empresasMap = Object.fromEntries((empresas || []).map((e: any) => [e.id, e.nome]))
    }

    const users = (data || []).map((u: any) => ({
      ...u,
      empresas_nome: u.empresa_id ? empresasMap[u.empresa_id] || null : null,
    }))

    return NextResponse.json({ success: true, data: users })
  } catch (error: any) {
    console.error('GET /api/usuarios error:', error)
    return NextResponse.json({ success: false, error: 'Erro ao buscar usuários: ' + error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'criar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const body = await request.json()
    const { email, password, nome, empresa_id, perfil, ativo = true, permissoes } = body

    if (!email || !password || !nome || !empresa_id) {
      return NextResponse.json(
        { success: false, error: 'Campos obrigatórios: email, password, nome, empresa_id' },
        { status: 400 }
      )
    }

    // Usuário só pode criar usuários na própria empresa (salvo admin_sistema)
    if (!auth.isSystemAdmin && parseInt(empresa_id, 10) !== auth.empresaId) {
      return NextResponse.json(
        { success: false, error: 'Você só pode criar usuários na sua empresa.' },
        { status: 403 }
      )
    }

    // 1. Criar usuário no Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nome }
    })

    if (authError) throw authError

    const authUserId = authData.user.id

    // 2. Criar registro na tabela usuarios
    const { data: userData, error: userError } = await supabase
      .from('usuarios')
      .insert([{
        id: authUserId,
        empresa_id: parseInt(empresa_id),
        nome,
        email,
        perfil: perfil || 'usuario',
        ativo
      }])
      .select()

    if (userError) {
      // Rollback: delete auth user if profile creation fails
      await supabase.auth.admin.deleteUser(authUserId)
      throw userError
    }

    // 3. Salvar permissões granulares (se fornecidas) ou aplicar defaults por perfil
    // Criar vinculo em usuario_empresas (empresa ativa)
    await supabase
      .from('usuario_empresas')
      .upsert([{ usuario_id: authUserId, empresa_id: parseInt(empresa_id), empresa_ativa: true }], { onConflict: 'usuario_id,empresa_id' })

    const modulosPermissoes = permissoes || getDefaultPermissions(perfil || 'usuario')
    const permissoesData = modulosPermissoes.map((modulo: string) => ({
      usuario_id: authUserId,
      modulo,
      visualizar: modulo !== 'acesso' || perfil === 'admin_sistema',
      criar: modulo !== 'acesso' && modulo !== 'configuracao',
      editar: modulo !== 'acesso' && modulo !== 'configuracao',
      deletar: perfil === 'admin_sistema' && modulo !== 'acesso' && modulo !== 'configuracao',
      exportar: modulo !== 'acesso'
    }))

    const { error: permError } = await supabase
      .from('permissoes')
      .insert(permissoesData)

    if (permError) console.error('Erro ao criar permissões padrão:', permError)

    return NextResponse.json({ success: true, data: userData[0] })
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao criar usuário' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'editar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const body = await request.json()
    const { id, permissoes, ...updateData } = body

    // Se está atualizando empresa_id, garantir que é número
    if (updateData.empresa_id !== undefined) {
      updateData.empresa_id = parseInt(updateData.empresa_id)
    }

    // Usuário só pode editar usuários da própria empresa (salvo admin_sistema)
    if (!auth.isSystemAdmin && updateData.empresa_id !== undefined && updateData.empresa_id !== auth.empresaId) {
      return NextResponse.json(
        { success: false, error: 'Você só pode editar usuários da sua empresa.' },
        { status: 403 }
      )
    }

    const { data, error } = await supabase
      .from('usuarios')
      .update(updateData)
      .eq('id', id)
      .select()

    if (error) throw error

    // Salvar/atualizar permissões granulares se fornecidas
    if (permissoes && Array.isArray(permissoes)) {
      // Remover permissões existentes do usuário
      await supabase.from('permissoes').delete().eq('usuario_id', id)

      // Inserir novas permissões
      if (permissoes.length > 0) {
        const permissoesData = permissoes.map((p: any) => ({
          usuario_id: id,
          modulo: p.modulo,
          visualizar: p.visualizar ?? false,
          criar: p.criar ?? false,
          editar: p.editar ?? false,
          deletar: p.deletar ?? false,
          exportar: p.exportar ?? false,
        }))
        await supabase.from('permissoes').insert(permissoesData)
      }
    }

    return NextResponse.json({ success: true, data: data[0] })
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao atualizar' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await autorizar(request, 'deletar')
    const resp = responderSeNaoAutenticado(auth)
    if (resp) return resp

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID do usuário é obrigatório' },
        { status: 400 }
      )
    }

    // Usuário só pode deletar usuários da própria empresa (salvo admin_sistema)
    if (!auth.isSystemAdmin) {
      const { data: alvo } = await supabase
        .from('usuarios')
        .select('empresa_id')
        .eq('id', id)
        .maybeSingle()

      if (!alvo || alvo.empresa_id !== auth.empresaId) {
        return NextResponse.json(
          { success: false, error: 'Você só pode deletar usuários da sua empresa.' },
          { status: 403 }
        )
      }
    }

    // 1. Deletar permissões do usuário
    const { error: permError } = await supabase
      .from('permissoes')
      .delete()
      .eq('usuario_id', id)

    if (permError) console.error('Erro ao deletar permissões:', permError)

    // 2. Deletar usuário da tabela usuarios
    const { error: userError } = await supabase
      .from('usuarios')
      .delete()
      .eq('id', id)

    if (userError) throw userError

    // 3. Deletar usuário do Supabase Auth
    const { error: authError } = await supabase.auth.admin.deleteUser(id)
    if (authError) console.error('Erro ao deletar usuário do Auth:', authError)

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao excluir usuário' },
      { status: 500 }
    )
  }
}

function getDefaultPermissions(perfil: string) {
  const allModules = [
    'dashboard',
    'financeiro',
    'prestacao',
    'cotacao',
    'cadastros',
    'acesso',
    'configuracao'
  ]

  if (perfil === 'admin_sistema') return allModules
  if (perfil === 'admin_empresa') return allModules.filter(m => m !== 'configuracao')
  // perfil 'usuario': apenas módulos com permissões atribuídas individualmente
  return []
}
