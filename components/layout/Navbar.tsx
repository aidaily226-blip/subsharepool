'use client'
import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSession, signIn, signOut } from 'next-auth/react'
import { Search, Menu, X, MessageSquare, LogOut, User, Shield } from 'lucide-react'
import { getInitials } from '@/lib/utils'
import { usePathname, useSearchParams } from 'next/navigation'

const TABS = [
  { id: 'subs', label: '📦 Subscriptions', href: '/?tab=subs' },
  { id: 'requests', label: '🙋 Requests', href: '/?tab=requests' },
  { id: 'trips', label: '✈️ Trips', href: '/?tab=trips' },
  { id: 'links', label: '🔗 Links', href: '/?tab=links' },
  { id: 'creators', label: '🌟 Creators', href: '/?tab=creators' },
  { id: 'feed', label: '💬 Community', href: '/?tab=feed' },
]

function TabLinks({ mobile, onClose }: { mobile?: boolean; onClose?: () => void }) {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const active = searchParams.get('tab') || 'subs'
  const isHome = pathname === '/'

  if (mobile) {
    return (
      <>
        <p className="text-xs text-gray-400 font-medium px-1 mt-1 mb-1">Browse</p>
        {TABS.map(tab => (
          <Link
            key={tab.id}
            href={tab.href}
            onClick={onClose}
            className={`px-3 py-2 rounded-lg text-sm transition-colors ${
              isHome && active === tab.id ? 'bg-brand/10 text-brand font-medium' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </>
    )
  }

  if (!isHome) return null
  return (
    <div className="border-t border-gray-100 bg-cream">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex overflow-x-auto">
          {TABS.map(tab => (
            <Link
              key={tab.id}
              href={tab.href}
              className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors shrink-0 ${
                active === tab.id
                  ? 'border-brand text-brand font-medium'
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

function Badge({ n }: { n: number }) {
  if (n <= 0) return null
  return (
    <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
      {n > 9 ? '9+' : n}
    </span>
  )
}

export default function Navbar() {
  const { data: session } = useSession()
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [unread, setUnread] = useState(0)

  const userName = session?.user?.name ?? ''
  const userEmail = session?.user?.email ?? ''
  const userImage = session?.user?.image ?? ''
  const userRole = (session?.user as { role?: string })?.role

  // Unread private messages, refreshed every 30 seconds
  useEffect(() => {
    if (!session) return
    const load = async () => {
      try {
        const res = await fetch('/api/messages/unread-count')
        const data = await res.json()
        setUnread(data.count || 0)
      } catch {}
    }
    load()
    const id = setInterval(load, 30000)
    return () => clearInterval(id)
  }, [session])

  // Save the visitor's country once per browser session
  useEffect(() => {
    if (!session) return
    if (sessionStorage.getItem('geo_sent')) return
    sessionStorage.setItem('geo_sent', '1')
    fetch('/api/me/geo', { method: 'POST' }).catch(() => {})
  }, [session])

  return (
    <nav className="bg-cream border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center gap-3 h-14">
          <Link href="/" className="shrink-0 flex items-center gap-2">
            <Image src="/logo.png" alt="SubSharePool" width={32} height={32} />
            <span className="text-base font-bold tracking-tight text-gray-900 hidden sm:block">
              Sub<span className="text-brand">Share</span>Pool
            </span>
          </Link>

          <div className="hidden sm:flex flex-1 max-w-xs">
            <div className="relative w-full">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search listings..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-full bg-white focus:outline-none focus:ring-2 focus:ring-brand"
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    const val = (e.target as HTMLInputElement).value.trim()
                    if (val) window.location.href = `/search?q=${encodeURIComponent(val)}`
                  }
                }}
              />
            </div>
          </div>

          <div className="flex-1" />

          <div className="hidden sm:flex items-center gap-1">
            <Link href="/blog" className="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">Blog</Link>

            {session ? (
              <>
                <Link href="/?tab=requests&new=1" className="btn-primary text-sm px-3 py-1.5 mr-1">
                  Post a request
                </Link>
                <Link href="/messages" className="relative p-2 text-gray-500 hover:text-brand transition-colors">
                  <MessageSquare size={18} />
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </Link>
                <div className="relative">
                  <button onClick={() => setProfileOpen(!profileOpen)} className="flex items-center gap-2 hover:opacity-80 ml-1">
                    {userImage ? (
                      <Image src={userImage} alt={userName} width={32} height={32} className="rounded-full" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-brand text-white text-xs font-medium flex items-center justify-center">
                        {getInitials(userName || 'U')}
                      </div>
                    )}
                  </button>
                  {profileOpen && (
                    <div className="absolute right-0 top-10 w-52 bg-white border border-gray-100 rounded-xl shadow-lg py-1 z-50">
                      <div className="px-3 py-2 border-b border-gray-100">
                        <p className="text-sm font-medium truncate">{userName}</p>
                        <p className="text-xs text-gray-400 truncate">{userEmail}</p>
                      </div>
                      <Link href="/dashboard" className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50" onClick={() => setProfileOpen(false)}>
                        📦 My Dashboard
                      </Link>
                      <Link href="/profile" className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50" onClick={() => setProfileOpen(false)}>
                        <User size={14} /> Profile
                      </Link>
                      <Link href="/messages" className="flex items-center justify-between px-3 py-2 text-sm text-gray-600 hover:bg-gray-50" onClick={() => setProfileOpen(false)}>
                        <span className="flex items-center gap-2"><MessageSquare size={14} /> Messages</span>
                        <Badge n={unread} />
                      </Link>
                      {userRole === 'admin' && (
                        <Link href="/admin" className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50" onClick={() => setProfileOpen(false)}>
                          <Shield size={14} /> Admin
                        </Link>
                      )}
                      <button onClick={() => signOut()} className="flex items-center gap-2 px-3 py-2 text-sm text-red-500 hover:bg-red-50 w-full text-left">
                        <LogOut size={14} /> Sign out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <button onClick={() => signIn('google')} className="btn-outline text-sm px-3 py-1.5">Sign in</button>
                <button onClick={() => signIn('google')} className="btn-primary text-sm px-3 py-1.5">Join free</button>
              </>
            )}
          </div>

          <button className="sm:hidden p-1 relative" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
            {!menuOpen && unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>
        </div>
      </div>

      <Suspense fallback={null}>
        <TabLinks />
      </Suspense>

      {menuOpen && (
        <div className="sm:hidden bg-white border-t border-gray-100 px-4 py-3 flex flex-col gap-1">
          <div className="relative mb-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search listings..."
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-full bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand"
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  const val = (e.target as HTMLInputElement).value.trim()
                  if (val) { window.location.href = `/search?q=${encodeURIComponent(val)}`; setMenuOpen(false) }
                }
              }}
            />
          </div>

          {session && (
            <Link href="/?tab=requests&new=1" className="btn-primary text-center mb-1" onClick={() => setMenuOpen(false)}>
              Post a request
            </Link>
          )}

          <Suspense fallback={null}>
            <TabLinks mobile onClose={() => setMenuOpen(false)} />
          </Suspense>

          <div className="border-t border-gray-100 my-2" />

          <Link href="/blog" className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg" onClick={() => setMenuOpen(false)}>
            📝 Blog
          </Link>

          {session ? (
            <>
              <Link href="/dashboard" className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg" onClick={() => setMenuOpen(false)}>
                📦 My Dashboard
              </Link>
              <Link href="/messages" className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg flex items-center justify-between" onClick={() => setMenuOpen(false)}>
                <span>💬 Messages</span>
                <Badge n={unread} />
              </Link>
              <Link href="/profile" className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg" onClick={() => setMenuOpen(false)}>
                👤 Profile
              </Link>
              {userRole === 'admin' && (
                <Link href="/admin" className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg" onClick={() => setMenuOpen(false)}>
                  🛡️ Admin
                </Link>
              )}
              <button onClick={() => signOut()} className="px-3 py-2 text-sm text-red-500 hover:bg-red-50 rounded-lg text-left">
                🚪 Sign out
              </button>
            </>
          ) : (
            <div className="flex gap-2 mt-1">
              <button onClick={() => signIn('google')} className="btn-outline flex-1">Sign in</button>
              <button onClick={() => signIn('google')} className="btn-primary flex-1">Join free</button>
            </div>
          )}
        </div>
      )}
    </nav>
  )
}
