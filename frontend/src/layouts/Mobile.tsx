import { Link, NavLink, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  Home,
  Clapperboard,
  Layers,
  Bookmark,
  History,
  Search,
  User,
  Users,
  LogIn,
  X,
  Shield,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { Avatar } from '@/components/ui/Avatar'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { adminUrl } from '@/api/client'
import { cn } from '@/lib/utils'

const drawerNav = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/movies', label: 'Movies', icon: Clapperboard },
  { to: '/genres', label: 'Genres', icon: Layers },
  { to: '/watchlist', label: 'Watchlist', icon: Bookmark },
  { to: '/continue-watching', label: 'Continue Watching', icon: History },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/people', label: 'People', icon: Users },
]

/** Mobile (< md) slide-in navigation drawer. */
export function MobileDrawer() {
  const open = useUiStore((s) => s.mobileOpen)
  const setOpen = useUiStore((s) => s.setMobileOpen)
  const { user, isAuthenticated } = useAuthStore()
  const navigate = useNavigate()

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-ink-border bg-ink-black md:hidden"
            aria-label="Mobile navigation"
          >
            <div className="flex h-16 items-center justify-between border-b border-ink-border px-4">
              <Logo />
              <button
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-hint-white transition hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-2">
              <ul className="space-y-1">
                {drawerNav.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                          isActive
                            ? 'border-l-[3px] border-brand-red bg-brand-red/10 text-pure-white [&_svg]:text-brand-red'
                            : 'border-l-[3px] border-transparent text-muted-white hover:text-white hover:bg-white/5',
                        )
                      }
                    >
                      <item.icon className="h-5 w-5" aria-hidden />
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="space-y-1 border-t border-ink-border p-3">
              {isAuthenticated && user ? (
                <>
                  {user.is_staff && (
                    <a
                      href={adminUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-white transition hover:bg-white/5 hover:text-white"
                    >
                      <Shield className="h-5 w-5" aria-hidden />
                      Admin Dashboard
                    </a>
                  )}
                  <Link
                    to="/profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 transition hover:bg-white/5"
                  >
                    <Avatar src={user.avatar_url} name={user.username} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm text-white">
                      {user.first_name || user.username}
                    </span>
                  </Link>
                </>
              ) : (
                <button
                  onClick={() => {
                    setOpen(false)
                    navigate('/login')
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-white transition hover:bg-white/5 hover:text-white"
                >
                  <LogIn className="h-5 w-5" aria-hidden />
                  Sign In
                </button>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

const tabNav = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/movies', label: 'Movies', icon: Clapperboard },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/watchlist', label: 'Watchlist', icon: Bookmark },
  { to: '/profile', label: 'Profile', icon: User },
]

/** Mobile bottom tab bar (md:hidden), 5 primary actions. */
export function BottomTabBar() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-ink-border bg-ink-black/95 backdrop-blur md:hidden"
      aria-label="Primary"
    >
      {tabNav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition',
              isActive ? 'text-brand-red' : 'text-muted-white hover:text-white',
            )
          }
        >
          <item.icon className="h-5 w-5" aria-hidden />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
