import { supabaseAdmin } from '@/lib/supabase'

const DAILY_LIMIT = 95                 // stay under Resend's 100/day free cap
const MERGE_WINDOW_MS = 30 * 60 * 1000 // one email per person per chat per 30 min
const ACTIVE_WINDOW_MS = 10 * 60 * 1000
const SITE = 'https://subsharepool.com'

type Kind = 'private' | 'group'

const first = (name?: string | null) => (name || 'Someone').split(' ')[0]

// ---------- queue ----------

async function enqueue(o: {
  userId: string; toEmail: string; kind: Kind; chatKey: string
  fromName: string; label?: string; preview: string; link: string; priority: 1 | 2
}) {
  const preview = o.preview.slice(0, 140)

  // 1. Merge into an email that is still waiting
  const { data: pending } = await supabaseAdmin
    .from('email_queue').select('id, message_count')
    .eq('user_id', o.userId).eq('chat_key', o.chatKey).eq('status', 'pending')
    .maybeSingle()
  if (pending) {
    await supabaseAdmin.from('email_queue')
      .update({ message_count: (pending.message_count || 1) + 1, preview, from_name: o.fromName })
      .eq('id', pending.id)
    return
  }

  // 2. If one went out recently, hold the next one until the window passes
  const since = new Date(Date.now() - MERGE_WINDOW_MS).toISOString()
  const { data: recent } = await supabaseAdmin
    .from('email_queue').select('sent_at')
    .eq('user_id', o.userId).eq('chat_key', o.chatKey).in('status', ['sent', 'sending'])
    .gte('sent_at', since).order('sent_at', { ascending: false }).limit(1).maybeSingle()
  const sendAfter = recent?.sent_at
    ? new Date(new Date(recent.sent_at).getTime() + MERGE_WINDOW_MS).toISOString()
    : new Date().toISOString()

  await supabaseAdmin.from('email_queue').insert({
    user_id: o.userId, to_email: o.toEmail, kind: o.kind, chat_key: o.chatKey,
    from_name: o.fromName, label: o.label || null, preview, link: o.link,
    priority: o.priority, send_after: sendAfter,
  })
}

// ---------- sending ----------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function build(row: any, token: string) {
  const n = row.message_count || 1
  const from = row.from_name || 'Someone'
  const subject = row.kind === 'private'
    ? (n === 1 ? `${from} sent you a message` : `${n} new messages from ${from}`)
    : (n === 1 ? `New message in ${row.label}` : `${n} new messages in ${row.label}`)
  const unsub = `${SITE}/api/email/unsubscribe?token=${token}`
  const text = `${subject}\n\n"${row.preview}"\n\nOpen it: ${row.link}\n\nStop these emails: ${unsub}`
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#111">
    <p style="font-size:16px"><b>${esc(subject)}</b></p>
    <p style="background:#f5f5f5;padding:12px;border-radius:8px;color:#444">${esc(row.preview || '')}</p>
    <p><a href="${row.link}" style="background:#7F77DD;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">Open on SubSharePool</a></p>
    <p style="font-size:12px;color:#888">Don't want these? <a href="${unsub}">Turn off message emails</a>.</p></div>`
  return { subject, text, html, unsub }
}

export async function drainQueue() {
  if (!process.env.RESEND_API_KEY) return

  // How many have gone out in the last 24 hours?
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { count } = await supabaseAdmin
    .from('email_queue').select('*', { count: 'exact', head: true })
    .in('status', ['sent', 'sending']).gte('sent_at', cutoff)
  const budget = DAILY_LIMIT - (count || 0)
  if (budget <= 0) return

  const { data: due } = await supabaseAdmin
    .from('email_queue').select('id')
    .eq('status', 'pending').lte('send_after', new Date().toISOString())
    .order('priority', { ascending: true }).order('created_at', { ascending: true })
    .limit(budget)
  if (!due || due.length === 0) return

  // Claim them. Only rows that were really still pending come back, so two runs never send the same email.
  const { data: claimed } = await supabaseAdmin
    .from('email_queue')
    .update({ status: 'sending', sent_at: new Date().toISOString() })
    .in('id', due.map(d => d.id)).eq('status', 'pending')
    .select('*, users(email_notifications, unsubscribe_token)')
  if (!claimed) return

  for (const row of claimed as any[]) {
    if (row.users?.email_notifications === false) {
      await supabaseAdmin.from('email_queue').update({ status: 'skipped', sent_at: null }).eq('id', row.id)
      continue
    }
    const { subject, text, html, unsub } = build(row, row.users?.unsubscribe_token)
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'SubSharePool <notify@subsharepool.com>',
          to: [row.to_email], subject, text, html,
          headers: { 'List-Unsubscribe': `<${unsub}>` },
        }),
      })
      if (!res.ok) throw new Error(await res.text())
      await supabaseAdmin.from('email_queue').update({ status: 'sent' }).eq('id', row.id)
    } catch (e) {
      const attempts = (row.attempts || 0) + 1
      await supabaseAdmin.from('email_queue').update({
        status: attempts >= 3 ? 'failed' : 'pending', attempts, sent_at: null,
      }).eq('id', row.id)
    }
  }
}

// Daily housekeeping: free stuck rows, delete old ones
export async function cleanupQueue() {
  const stuck = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  await supabaseAdmin.from('email_queue')
    .update({ status: 'pending', sent_at: null }).eq('status', 'sending').lt('sent_at', stuck)
  const old = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  await supabaseAdmin.from('email_queue')
    .delete().in('status', ['sent', 'failed', 'skipped']).lt('created_at', old)
}

// ---------- called from the message routes ----------

export async function notifyPrivate(o: { senderId: string; senderName: string; receiverId: string; body: string }) {
  const { data: r } = await supabaseAdmin
    .from('users').select('id, email, email_notifications').eq('id', o.receiverId).maybeSingle()
  if (!r?.email || r.email_notifications === false) return
  await enqueue({
    userId: r.id, toEmail: r.email, kind: 'private', chatKey: `dm:${o.senderId}`,
    fromName: first(o.senderName), preview: o.body,
    link: `${SITE}/messages?userId=${o.senderId}`, priority: 1,
  })
  await drainQueue()
}

export async function notifyGroup(o: { chatId: string; senderId: string; senderName: string; body: string }) {
  const { data: chat } = await supabaseAdmin
    .from('listing_chats').select('listing_id, listing_type').eq('id', o.chatId).maybeSingle()
  if (!chat) return

  let label = 'a group chat'
  if (chat.listing_type === 'subscription') {
    const { data } = await supabaseAdmin.from('subscriptions').select('name').eq('id', chat.listing_id).maybeSingle()
    if (data?.name) label = data.name
  } else if (chat.listing_type === 'trip') {
    const { data } = await supabaseAdmin.from('trips').select('title').eq('id', chat.listing_id).maybeSingle()
    if (data?.title) label = data.title
  } else if (chat.listing_type === 'feed') {
    const { data } = await supabaseAdmin.from('feed_posts').select('body').eq('id', chat.listing_id).maybeSingle()
    if (data?.body) label = data.body.length > 40 ? `${data.body.slice(0, 40)}...` : data.body
  }

  const { data: members } = await supabaseAdmin
    .from('listing_chat_members').select('user_id').eq('chat_id', o.chatId).neq('user_id', o.senderId)
  const ids = (members || []).map(m => m.user_id)
  if (ids.length === 0) return

  // Skip people who just wrote in this chat, they are already looking at it
  const recently = new Date(Date.now() - ACTIVE_WINDOW_MS).toISOString()
  const { data: active } = await supabaseAdmin
    .from('listing_messages').select('user_id').eq('chat_id', o.chatId).in('user_id', ids).gte('created_at', recently)
  const activeIds = new Set((active || []).map(a => a.user_id))

  const { data: people } = await supabaseAdmin
    .from('users').select('id, email, email_notifications').in('id', ids)

  for (const p of people || []) {
    if (!p.email || p.email_notifications === false || activeIds.has(p.id)) continue
    await enqueue({
      userId: p.id, toEmail: p.email, kind: 'group', chatKey: `group:${o.chatId}`,
      fromName: first(o.senderName), label, preview: o.body, link: `${SITE}/messages`, priority: 2,
    })
  }
  await drainQueue()
}
