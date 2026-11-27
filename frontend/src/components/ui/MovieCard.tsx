import { Link } from 'react-router-dom'
import { Play, Star } from 'lucide-react'
import type { Movie } from '@/types'
import { Badge } from './Badge'
import { cn, formatRating } from '@/lib/utils'

/**
 * Poster card used in rows and grids.
 * - 2:3 poster, gradient fallback with title initial
 * - Hover: elevation + red glow + play overlay
 * - Title, year, rating badge
 */
export function MovieCard({
  movie,
  className,
}: {
  movie: Pick<Movie, 'slug' | 'title' | 'thumbnail_url' | 'upload_time' | 'average_rating' | 'category'>
  className?: string
}) {
  const year = new Date(movie.upload_time).getFullYear()

  return (
    <Link
      to={`/movies/${movie.slug}`}
      className={cn('group block w-40 shrink-0 sm:w-44', className)}
      aria-label={`View details for ${movie.title}`}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg border border-ink-border bg-ink-surface transition-all duration-200 ease-out group-hover:-translate-y-1 group-hover:border-hint-white/40 group-hover:shadow-red-glow-sm">
        {movie.thumbnail_url ? (
          <img
            src={movie.thumbnail_url}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-ink-elevated to-ink-surface">
            <span className="text-4xl font-extrabold text-hint-white">{movie.title.charAt(0)}</span>
          </div>
        )}

        {/* Hover overlay with play CTA */}
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/80 via-black/10 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-red text-white shadow-red-glow transition-transform duration-200 group-hover:scale-110">
            <Play className="h-5 w-5 translate-x-0.5 fill-white" aria-hidden />
          </span>
        </div>

        {/* Rating badge (subtle gold, IMDb-style) */}
        {movie.average_rating > 0 && (
          <Badge variant="rating" className="absolute left-2 top-2 gap-0.5">
            <Star className="h-3 w-3 fill-ink-black" aria-hidden />
            {formatRating(movie.average_rating)}
          </Badge>
        )}
      </div>

      <div className="mt-2 space-y-0.5 px-0.5">
        <p className="truncate text-sm font-semibold text-pure-white group-hover:text-white">
          {movie.title}
        </p>
        <p className="text-xs text-hint-white tabular-nums">
          {year}
          {movie.category?.name ? ` · ${movie.category.name}` : ''}
        </p>
      </div>
    </Link>
  )
}
