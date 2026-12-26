'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'

interface Req {
  id: string
  service: string
  max_price: number | null
  currency: string
  city: string | null
  users: { name: string }
}

const SYMBOLS: Record<string, string> = {
  INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED ', SGD: 'SGD ', AUD: 'A$',
}

const ACTIONS = [
  {
    href: '/?tab=requests&new=1',
    title: 'Ask for a split',
    text: "Say what you want and what you'd pay. You don't need to own a plan.",
  },
  {
    href: '/dashboard',
    title: 'Share a plan you pay for',
    text: 'Fill the empty seats on Netflix, Spotify, ChatGPT and more.',
  },
  {
    href: '/?tab=trips',
    title: 'Find a carpool or trip',
    text: 'Post your route, or join someone heading the same way.',
  },
]

export default function WelcomePanel() {
  const { data: session } = useSession()
  const [reqs, setReqs] = useState<Req[]>([])
  const first = (session?.user?.name || '').split(' ')[0]

  useEffect(() => {
    fetch('/api/requests')
      .then(r => r.json())
      .then(j => setReqs(Array.isArray(j) ? j : []))
      .catch(() => {})
  }, [])

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-2">
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">
        {first ? `Hi ${first}, what do you want to do today?` : 'What do you want to do today?'}
      </h1>
      <p className="text-gray-500 text-sm mb-6">Pick one. Each takes about a minute.</p>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 flex flex-col gap-3">
          {ACTIONS.map(a => (
            <Link
              key={a.href}
              href={a.href}
              className="bg-white border border-gray-100 rounded-2xl p-5 hover:border-brand transition-colors"
            >
              <p className="font-semibold text-gray-900 mb-1">{a.title}</p>
              <p className="text-sm text-gray-500">{a.text}</p>
            </Link>
          ))}
        </div>

        <div className="lg:col-span-2 bg-white border border-gray-100 rounded-2xl p-5">
          <p className="font-semibold text-gray-900 mb-3">
            {reqs.length > 0
              ? `${reqs.length} ${reqs.length === 1 ? 'person is' : 'people are'} looking for a split`
              : 'Open requests'}
          </p>

          {reqs.length === 0 ? (
            <p className="text-sm text-gray-500">
              Nothing posted yet. If you post one, it will be the first thing others see.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {reqs.slice(0, 4).map(r => (
                <Link key={r.id} href="/?tab=requests" className="block group">
                  <p className="text-sm text-gray-900 group-hover:text-brand transition-colors">
                    {r.users?.name} wants {r.service}
                  </p>
                  <p className="text-xs text-gray-400">
                    {r.max_price ? `up to ${SYMBOLS[r.currency] || r.currency + ' '}${r.max_price}` : 'any price'}
                    {r.city ? `, ${r.city}` : ''}
                  </p>
                </Link>
              ))}
            </div>
          )}

          <Link href="/?tab=requests" className="inline-block text-sm text-brand font-medium mt-4 hover:underline">
            See all requests
          </Link>
        </div>
      </div>
    </div>
  )
}
