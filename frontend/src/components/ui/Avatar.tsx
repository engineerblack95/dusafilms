import { cn } from '@/lib/utils'

/** Avatar with initials fallback — used in sidebar, comments, profile. */
export function Avatar({
  src,
  name,
  size = 'md',
  className,
}: {
  src?: string | null
  name: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-16 w-16 text-lg',
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink-elevated font-semibold text-muted-white ring-1 ring-ink-border',
        sizes[size],
        className,
      )}
      aria-hidden={src ? undefined : true}
    >
      {src ? (
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        name.charAt(0).toUpperCase() || '?'
      )}
    </span>
  )
}
