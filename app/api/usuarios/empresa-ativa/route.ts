import { NextRequest, NextResponse } from 'next/server'
export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_KEY || ''
)

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ success: false, error: 'Não autenticado' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Sessão inválida' }, { status: 401 })
    }

    const body = await request.json()
    const { empresa_id } = body

    if (!empresa_id) {
      return NextResponse.json({ success: false, error: 'empresa_id é obrigatório' }, { status: 400 })
    }

    const empIdNum = parseInt(empresa_id, 10)

    // 1. Atualizar usuarios.empresa_id usando admin (ignora RLS com segurança)
    const { error: userError } = await supabaseAdmin
      .from('usuarios')
      .update({ empresa_id: empIdNum })
      .eq('id', user.id)

    if (userError) throw userError

    // 2. Atualizar usuarios_empresas
    await supabaseAdmin
      .from('usuarios_empresas')
      .update({ empresa_ativa: false })
      .eq('usuario_id', user.id)

    await supabaseAdmin
      .from('usuarios_empresas')
      .update({ empresa_ativa: true })
      .eq('usuario_id', user.id)
      .eq('empresa_id', empIdNum)

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Erro ao atualizar empresa ativa:', error)
    return NextResponse.json({ success: false, error: error?.message || 'Erro interno' }, { status: 500 })
  }
}
