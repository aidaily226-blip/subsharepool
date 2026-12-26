import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'

// Vercel puts the visitor's real country in a request header.
// Only fills country if it is still empty, so it never overwrites.
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ ok: false })

  const country = req.headers.get('x-vercel-ip-country')
  const city = req.headers.get('x-vercel-ip-city')
  if (!country) return NextResponse.json({ ok: false })

  await supabaseAdmin
    .from('users')
    .update({ country, city: city ? decodeURIComponent(city) : null })
    .eq('email', session.user.email)
    .is('country', null)

  return NextResponse.json({ ok: true })
}
