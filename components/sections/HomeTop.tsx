'use client'
import { useSession } from 'next-auth/react'
import Hero from './Hero'
import WelcomePanel from './WelcomePanel'

// Signed-in people get a short "what do you want to do" panel.
// Everyone else (and search engines) still get the full landing Hero.
export default function HomeTop() {
  const { status } = useSession()
  return status === 'authenticated' ? <WelcomePanel /> : <Hero />
}
