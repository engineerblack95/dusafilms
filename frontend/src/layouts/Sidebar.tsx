import { useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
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
  Settings,
  LogIn,
  LogOut,
  Globe,
  Crown,
  Shield,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { Avatar } from '@/components/ui/Avatar'
import { toast } from '@/components/ui/Toast'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { fetchCategories } from '@/api/movies'
import { adminUrl } from '@/api/client'
import { cn } from '@/lib/utils'

const primaryNav = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/movies', label: 'Movies', icon: Clapperboard },
  { to: '/watchlist', label: 'Watchlist', icon: Bookmark },
  { to: '/continue-watching', label: 'Continue Watching', icon: History },
]

const secondaryNav = [
  { to: '/search', label: 'Search', icon: Search },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/people', label: 'People', icon: Users },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar() {
  const collapsed = useUiStore((s) => s.collapsed)
  const toggleCollapsed = useUiStore((s) => s.toggleCollapsed)
  const { user, isAuthenticated, logout } = useAuthStore()
  const navigate = useNavigate()

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-ink-border bg-ink-black',
        'transition-[width] duration-200 ease-out md:flex',
        collapsed ? 'w-20' : 'w-60',
      )}
      aria-label="Main navigation"
    >
      {/* 1. Logo */}
      <div className="flex h-16 items-center px-4">
        <Logo collapsed={collapsed} />
        <button
          onClick={toggleCollapsed}
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-hint-white transition hover:bg-white/5 hover:text-white"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronsRight className="h-5 w-5" aria-hidden />
          ) : (
            <ChevronsLeft className="h-5 w-5" aria-hidden />
          )}
        </button>
      </div>

      {/* 2. Primary nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-1">
          {primaryNav.map((item) => (
            <NavItem key={item.to} {...item} collapsed={collapsed} />
          ))}

          {/* 3. Divider */}
          <li className="my-2 border-t border-ink-border" aria-hidden />

          {/* Genres — expandable, fetched from the API */}
          <GenresItem collapsed={collapsed} />

          {secondaryNav.map((item) => (
            <NavItem key={item.to} {...item} collapsed={collapsed} />
          ))}
        </ul>
      </nav>

      {/* 4. Bottom: premium upsell, language placeholder, auth */}
      <div className="space-y-3 border-t border-ink-border p-3">
        {!collapsed && (
          <Link
            to="/premium"
            className="flex items-center gap-3 rounded-lg bg-gradient-to-r from-brand-red/15 to-transparent p-3 transition hover:from-brand-red/25"
          >
            <Crown className="h-5 w-5 shrink-0 text-brand-red" aria-hidden />
            <span className="text-xs leading-tight text-muted-white">
              <strong className="text-white">Go Premium</strong>
              <br />
              4K, downloads, no ads
            </span>
          </Link>
        )}

        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-white transition hover:bg-white/5 hover:text-white"
          aria-label="Language: English (placeholder)"
        >
          <Globe className="h-5 w-5 shrink-0" aria-hidden />
          {!collapsed && (
            <span className="flex-1 text-left">
              EN
              <span className="ml-1 text-xs text-hint-white">· RW · FR</span>
            </span>
          )}
        </button>

        {/* Admin dashboard — staff accounts only */}
        {isAuthenticated && user?.is_staff && (
          <a
            href={adminUrl}
            target="_blank"
            rel="noreferrer"
            title={collapsed ? 'Django Admin' : undefined}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-white transition hover:bg-white/5 hover:text-white"
          >
            <Shield className="h-5 w-5 shrink-0" aria-hidden />
            {!collapsed && <span className="flex-1 text-left">Admin Dashboard</span>}
          </a>
        )}

        {isAuthenticated && user ? (
          <div className="flex items-center gap-3 rounded-lg px-3 py-2">
            <Avatar src={user.avatar_url} name={user.username} size="sm" />
            {!collapsed && (
              <>
                <Link
                  to="/profile"
                  className="min-w-0 flex-1 truncate text-sm text-white"
                  title={user.username}
                >
                  {user.first_name || user.username}
                </Link>
                <button
                  onClick={() => {
                    logout()
                    toast.info('Signed out.')
                    navigate('/')
                  }}
                  aria-label="Sign out"
                  className="text-hint-white transition hover:text-brand-red"
                >
                  <LogOut className="h-5 w-5" aria-hidden />
                </button>
              </>
            )}
          </div>
        ) : (
          <NavItem to="/login" label="Sign In" icon={LogIn} collapsed={collapsed} />
        )}
      </div>
    </aside>
  )
}

/** Sidebar item with the red active treatment. */
function NavItem({
  to,
  label,
  icon: Icon,
  collapsed,
  end = false,
}: {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  collapsed: boolean
  end?: boolean
}) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        title={collapsed ? label : undefined}
        className={({ isActive }) =>
          cn(
            'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
            collapsed && 'justify-center px-0',
            isActive
              ? 'border-l-[3px] border-brand-red bg-brand-red/10 text-pure-white [&_svg]:text-brand-red'
              : 'border-l-[3px] border-transparent text-muted-white hover:text-pure-white hover:bg-white/5',
          )
        }
      >
        <Icon className="h-5 w-5 shrink-0 transition-all duration-200 group-hover:drop-shadow-[0_0_6px_rgba(229,9,20,0.6)]" aria-hidden />
        {!collapsed && <span className="truncate">{label}</span>}
      </NavLink>
    </li>
  )
}

/** Expandable Genres section — loads real categories from the API. */
function GenresItem({ collapsed }: { collapsed: boolean }) {
  const [open, setOpen] = useState(false)
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  })

  return (
    <li>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title={collapsed ? 'Genres' : undefined}
        className={cn(
          'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-white transition hover:bg-white/5 hover:text-white',
          collapsed && 'justify-center px-0',
        )}
      >
        <Layers className="h-5 w-5 shrink-0" aria-hidden />
        {!collapsed && (
          <>
            <span className="flex-1 text-left">Genres</span>
            <ChevronDown
              className={cn('h-4 w-4 transition-transform duration-200', open && 'rotate-180')}
              aria-hidden
            />
          </>
        )}
      </button>

      {!collapsed && open && (
        <ul className="mt-1 space-y-0.5 pl-8">
          {(categories ?? []).map((cat) => (
            <li key={cat.id}>
              <Link
                to={`/genres/${cat.slug}`}
                className="block rounded-md px-3 py-1.5 text-sm text-hint-white transition hover:text-white"
              >
                {cat.name}
              </Link>
            </li>
          ))}
          {categories?.length === 0 && (
            <li className="px-3 py-1.5 text-xs text-hint-white">No genres yet</li>
          )}
        </ul>
      )}
    </li>
  )
}
