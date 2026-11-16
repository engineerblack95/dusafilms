import { Outlet } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { MobileDrawer, BottomTabBar } from './Mobile'
import { Logo } from '@/components/Logo'
import { useUiStore } from '@/store/uiStore'

/**
 * App shell: fixed vertical sidebar (desktop), slide-in drawer +
 * bottom tab bar (mobile). Content margin follows the sidebar width.
 */
export default function PublicLayout() {
  const collapsed = useUiStore((s) => s.collapsed)
  const setMobileOpen = useUiStore((s) => s.setMobileOpen)

  return (
    <div className="min-h-screen bg-ink-black text-pure-white">
      <Sidebar />
      <MobileDrawer />
      <BottomTabBar />

      {/* Mobile top bar with hamburger */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink-border bg-ink-black/95 px-4 backdrop-blur md:hidden">
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-white transition hover:bg-white/5 hover:text-white"
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>
        <Logo />
      </div>

      {/* Content — margin tracks sidebar (desktop only) */}
      <main
        className={
          'mx-auto max-w-7xl px-4 py-8 pb-28 sm:px-6 md:pb-12 transition-[margin] duration-200 ease-out ' +
          (collapsed ? 'md:ml-20 md:max-w-[calc(100%-5rem)]' : 'md:ml-60 md:max-w-[calc(100%-15rem)]')
        }
      >
        <Outlet />
      </main>
    </div>
  )
}
