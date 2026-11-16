import { Outlet } from 'react-router-dom'

/**
 * Placeholder layout. Phase 5 replaces the top nav with the premium
 * vertical sidebar. Content is centered with the design system tokens.
 */
export default function PublicLayout() {
  return (
    <div className="min-h-screen bg-ink-black text-pure-white">
      <header className="border-b border-ink-border px-6 py-4">
        <span className="text-xl font-extrabold tracking-tight">
          DUSA<span className="text-brand-red">FILMS</span>
        </span>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  )
}
