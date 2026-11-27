import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/apiErrors'
import { Skeleton, MovieCardSkeleton } from './Skeleton'
import { MovieCard } from './MovieCard'
import { ErrorState } from './ErrorState'
import type { Movie } from '@/types'

/** Title + optional "See all" link for horizontal rows. */
export function SectionHeading({
  title,
  action,
  className,
}: {
  title: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-4 flex items-baseline justify-between gap-4', className)}>
      <h2 className="text-xl font-bold tracking-tight text-pure-white">{title}</h2>
      {action}
    </div>
  )
}

/** Horizontal scroll row of MovieCards with loading, empty, and error states. */
export function MovieRow({
  title,
  movies,
  isLoading,
  action,
  error,
  onRetry,
  emptyMessage = 'Nothing here yet.',
}: {
  title: string
  movies: Movie[] | undefined
  isLoading: boolean
  action?: React.ReactNode
  error?: unknown
  onRetry?: () => void
  emptyMessage?: string
}) {
  return (
    <section aria-label={title} aria-busy={isLoading}>
      <SectionHeading title={title} action={action} />
      <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <MovieCardSkeleton key={i} />)
        ) : error ? (
          <ErrorState
            className="w-full py-6"
            message={getApiErrorMessage(error, 'Could not load this row.')}
            onRetry={onRetry}
          />
        ) : movies?.length ? (
          movies.map((movie) => <MovieCard key={movie.id} movie={movie} />)
        ) : (
          <p className="py-6 text-sm text-muted-white">{emptyMessage}</p>
        )}
      </div>
    </section>
  )
}

/** Vertical grid of MovieCards with loading, empty, and error states. */
export function MovieGrid({
  movies,
  isLoading,
  emptyMessage = 'Nothing here yet.',
  error,
  onRetry,
}: {
  movies: Movie[] | undefined
  isLoading: boolean
  emptyMessage?: string
  error?: unknown
  onRetry?: () => void
}) {
  if (error) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Could not load movies.')}
        onRetry={onRetry}
      />
    )
  }

  if (!isLoading && !movies?.length) {
    return <p role="status" className="py-16 text-center text-muted-white">{emptyMessage}</p>
  }

  return (
    <div
      aria-busy={isLoading}
      className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
    >
      {isLoading
        ? Array.from({ length: 10 }).map((_, i) => <MovieCardSkeleton key={i} />)
        : movies?.map((movie) => <MovieCard key={movie.id} movie={movie} className="w-full" />)}
    </div>
  )
}

/** Skeleton for the movie detail hero. */
export function DetailHeroSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="aspect-video w-full" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-24 w-full" />
    </div>
  )
}
