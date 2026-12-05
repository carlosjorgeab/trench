import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY!

const supabase = createClient(supabaseUrl, supabaseAnonKey)
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') || '/dashboard'

  if (code) {
    const { data: { session }, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && session?.user) {
      const authUser = session.user

      // Check if user exists in usuarios table
      const { data: existingUser } = await supabaseAdmin
        .from('usuarios')
        .select('id, empresa_id, perfil, ativo')
        .eq('id', authUser.id)
        .maybeSingle()

      if (existingUser) {
        // User exists, check if active
        if (!existingUser.ativo) {
          return NextResponse.redirect(new URL('/auth/login?error=conta_inativa', request.url))
        }

        return NextResponse.redirect(new URL(next, request.url))
      }

      // Se não existe na tabela usuarios, verificar se é @trench.com (admin_sistema)
      if (authUser.email?.includes('@trench.com')) {
        await supabaseAdmin
          .from('usuarios')
          .upsert([{
            id: authUser.id,
            email: authUser.email,
            nome: authUser.user_metadata?.full_name || authUser.user_metadata?.name || 'Administrador do Sistema',
            perfil: 'admin_sistema',
            ativo: true,
          }], { onConflict: 'id' })

        return NextResponse.redirect(new URL(next, request.url))
      }

      return NextResponse.redirect(new URL('/auth/login?error=usuario_nao_cadastrado', request.url))
    }
  }

  // Error or no code - redirect to login
  return NextResponse.redirect(new URL('/auth/login?error=oauth_failed', request.url))
}
