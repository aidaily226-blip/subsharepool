'use client'
import { useEffect, useState, useCallback } from 'react'

export type ChatStat = { people: number; messages: number }
export type ChatStats = Record<string, ChatStat>

// Loads conversation counts for a list of cards in one request.
// Works for visitors who are not logged in.
export function useChatStats(ids: string[], type: 'subscription' | 'trip' | 'feed') {
  const [stats, setStats] = useState<ChatStats>({})
  const [tick, setTick] = useState(0)
  const key = ids.join(',')

  useEffect(() => {
    if (!key) { setStats({}); return }
    let cancelled = false
    fetch(`/api/listing-chat/stats?type=${type}&ids=${key}`)
      .then(r => r.json())
      .then(j => { if (!cancelled) setStats(j && typeof j === 'object' && !Array.isArray(j) ? j : {}) })
      .catch(() => { if (!cancelled) setStats({}) })
    return () => { cancelled = true }
  }, [key, type, tick])

  const refresh = useCallback(() => setTick(t => t + 1), [])
  return { stats, refresh }
}

// Shows nothing at all when there is no conversation yet
export function ActivityBadge({ stat }: { stat?: ChatStat }) {
  if (!stat || stat.people < 1) return null
  return (
    <div className="flex items-center gap-1.5 mb-3">
      <span className="text-sm">💬</span>
      <p className="text-sm font-bold text-gray-800">
        {stat.people} {stat.people === 1 ? 'person' : 'people'} talking, {stat.messages} {stat.messages === 1 ? 'message' : 'messages'}
      </p>
    </div>
  )
}
