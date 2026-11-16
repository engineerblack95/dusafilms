import { cn } from '@/lib/utils'

/** Dark-theme skeleton loaders. Compose with className for size/shape. */
export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('animate-pulse rounded-lg bg-ink-elevated', className)}
      aria-hidden
      {...props}
    />
  )
}

/** Matches MovieCard proportions for rows/grids. */
export function MovieCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('w-40 shrink-0 space-y-2 sm:w-44', className)}>
      <Skeleton className="aspect-[2/3] w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  )
}
