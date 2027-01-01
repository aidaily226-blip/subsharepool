import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

const TABLE: Record<string, string> = {
  subscription: 'subscriptions',
  trip: 'trips',
  feed: 'feed_posts',
}

// Public. Returns only counts, never names or message text.
// Listings with no real activity are left out of the answer, so cards show nothing for them.
export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams
  const table = TABLE[sp.get('type') || '']
  const ids = (sp.get('ids') || '')
    .split(',')
    .filter(s => /^[0-9a-f-]{36}$/i.test(s))
    .slice(0, 60)

  if (!table || ids.length === 0) return NextResponse.json({})

  const { data: chats } = await supabaseAdmin
    .from('listing_chats').select('id, listing_id').in('listing_id', ids)
  if (!chats || chats.length === 0) return NextResponse.json({})

  // Who owns each listing, so their own messages don't count as "someone interested"
  const { data: listings } = await supabaseAdmin
    .from(table).select('id, user_id').in('id', ids)
  const owner = new Map<string, string>()
  ;(listings || []).forEach((l: any) => owner.set(l.id, l.user_id))

  const chatToListing = new Map<string, string>()
  chats.forEach(c => chatToListing.set(c.id, c.listing_id))

  const { data: msgs } = await supabaseAdmin
    .from('listing_messages').select('chat_id, user_id')
    .in('chat_id', chats.map(c => c.id)).limit(5000)

  const messages: Record<string, number> = {}
  const people: Record<string, Set<string>> = {}

  for (const m of msgs || []) {
    const listingId = chatToListing.get(m.chat_id)
    if (!listingId) continue
    messages[listingId] = (messages[listingId] || 0) + 1
    if (m.user_id !== owner.get(listingId)) {
      if (!people[listingId]) people[listingId] = new Set()
      people[listingId].add(m.user_id)
    }
  }

  const out: Record<string, { people: number; messages: number }> = {}
  for (const id of Object.keys(messages)) {
    const n = people[id]?.size || 0
    if (n > 0) out[id] = { people: n, messages: messages[id] }
  }

  return NextResponse.json(out, { headers: { 'Cache-Control': 'no-store' } })
}
