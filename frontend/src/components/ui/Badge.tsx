import { cn } from '@/lib/utils'

type BadgeVariant = 'genre' | 'quality' | 'rating' | 'outline'

const variantClasses: Record<BadgeVariant, string> = {
  genre: 'bg-ink-elevated text-muted-white hover:text-pure-white',
  quality: 'bg-brand-red text-white',
  rating: 'bg-rating-gold text-ink-black font-bold tabular-nums',
  outline: 'border border-ink-border text-muted-white',
}

export function Badge({
  variant = 'genre',
  className,
  ...props
}: React.ComponentProps<'span'> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  )
}
