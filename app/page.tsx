import { Suspense } from 'react'
import HomeTabs from '@/components/sections/HomeTabs'
import HomeTop from '@/components/sections/HomeTop'

export default function HomePage() {
  return (
    <>
      <HomeTop />
      <Suspense fallback={<div className="text-center py-16 text-gray-400">Loading...</div>}>
        <HomeTabs />
      </Suspense>
    </>
  )
}
