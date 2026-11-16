import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

/**
 * DUSAFILMS wordmark: red dot before the name (or red FILMS).
 * Used in the sidebar (Phase 5) and auth pages.
 */
export function Logo({
  className,
  to = '/',
  collapsed = false,
}: {
  className?: string
  to?: string
  collapsed?: boolean
}) {
  return (
    <Link
      to={to}
      aria-label="Dusafilms home"
      className={cn('group inline-flex items-center gap-2.5', className)}
    >
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand-red shadow-red-glow-sm transition-transform duration-200 group-hover:scale-125"
        aria-hidden
      />
      {!collapsed && (
        <span className="text-lg font-extrabold tracking-tight text-pure-white">
          DUSA<span className="text-brand-red">FILMS</span>
        </span>
      )}
    </Link>
  )
}
