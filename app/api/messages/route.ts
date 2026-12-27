import { NextResponse, after } from 'next/server'
import { auth } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase'
import { notifyPrivate } from '@/lib/emailQueue'

// GET: all conversations, or the messages with one user
export async function GET(req: Request) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: currentUser } = await supabaseAdmin
    .from('users').select('id').eq('email', session.user.email).single()
  if (!currentUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const otherUserId = new URL(req.url).searchParams.get('userId')

  if (otherUserId) {
    const { data, error } = await supabaseAdmin
      .from('messages')
      .select('*, sender:sender_id(id, name, image, email), receiver:receiver_id(id, name, image, email)')
      .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUser.id})`)
      .order('created_at', { ascending: true })
    if (error) return NextResponse.json([], { status: 200 })
    return NextResponse.json(data || [])
  }

  const { data, error } = await supabaseAdmin
    .from('messages')
    .select('*, sender:sender_id(id, name, image, email), receiver:receiver_id(id, name, image, email)')
    .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`)
    .order('created_at', { ascending: false })
  if (error) return NextResponse.json({ data: [], currentUserId: currentUser.id })
  return NextResponse.json({ data: data || [], currentUserId: currentUser.id })
}

// POST: send a private message, then queue an email to the receiver
export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { receiver_id, body } = await req.json()
  if (!receiver_id || !body?.trim()) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }

  const { data: currentUser } = await supabaseAdmin
    .from('users').select('id, name').eq('email', session.user.email).single()
  if (!currentUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const text = String(body).trim().slice(0, 2000)
  const { data, error } = await supabaseAdmin
    .from('messages')
    .insert({ sender_id: currentUser.id, receiver_id, body: text, read: false })
    .select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Runs after the response is sent, so a mail problem never blocks chat
  after(async () => {
    try {
      await notifyPrivate({
        senderId: currentUser.id, senderName: currentUser.name || 'Someone',
        receiverId: receiver_id, body: text,
      })
    } catch (e) { console.error('private email error', e) }
  })

  return NextResponse.json(data)
}
