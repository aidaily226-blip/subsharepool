import { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get('token')
  let done = false
  if (token && /^[0-9a-f-]{36}$/i.test(token)) {
    const { data } = await supabaseAdmin
      .from('users').update({ email_notifications: false })
      .eq('unsubscribe_token', token).select('id')
    done = !!data && data.length > 0
  }
  const msg = done
    ? "You won't get message emails from SubSharePool any more."
    : 'This link is not valid.'
  return new Response(
    `<html><body style="font-family:Arial,sans-serif;text-align:center;padding:60px"><p>${msg}</p><p><a href="https://subsharepool.com">Back to SubSharePool</a></p></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}
