import { cn } from '@/lib/utils'
import { Skeleton, MovieCardSkeleton } from './Skeleton'
import { MovieCard } from './MovieCard'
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

/** Horizontal scroll row of MovieCards with skeleton loading state. */
export function MovieRow({
  title,
  movies,
  isLoading,
  action,
}: {
  title: string
  movies: Movie[] | undefined
  isLoading: boolean
  action?: React.ReactNode
}) {
  return (
    <section aria-label={title}>
      <SectionHeading title={title} action={action} />
      <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => <MovieCardSkeleton key={i} />)
          : movies?.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
      </div>
    </section>
  )
}

/** Vertical grid of MovieCards. */
export function MovieGrid({
  movies,
  isLoading,
  emptyMessage = 'Nothing here yet.',
}: {
  movies: Movie[] | undefined
  isLoading: boolean
  emptyMessage?: string
}) {
  if (!isLoading && !movies?.length) {
    return <p className="py-16 text-center text-muted-white">{emptyMessage}</p>
  }
  return (
    <div className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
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
