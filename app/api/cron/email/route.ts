import { NextRequest, NextResponse } from 'next/server'
import { drainQueue, cleanupQueue } from '@/lib/emailQueue'

// Runs once a day (Vercel free plan limit). Sends what is waiting and deletes old rows.
export async function GET(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  await cleanupQueue()
  await drainQueue()
  return NextResponse.json({ ok: true })
}
