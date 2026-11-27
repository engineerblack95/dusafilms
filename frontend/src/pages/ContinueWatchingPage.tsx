import { useEffect } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { History, Play } from 'lucide-react'
import { Button, ErrorState, SectionHeading, toast } from '@/components/ui'
import { Card, CardBody } from '@/components/ui/Card'
import { api } from '@/api/client'
import { fetchMovie } from '@/api/movies'
import type { Movie, Paginated, WatchProgressEntry } from '@/types'
import { getApiErrorMessage } from '@/lib/apiErrors'
import { formatTimeAgo } from '@/lib/utils'

export default function ContinueWatchingPage() {
  const navigate = useNavigate()

  const { data: progressEntries, isLoading, error, refetch } = useQuery({
    queryKey: ['progress'],
    queryFn: async () => (await api.get<Paginated<WatchProgressEntry>>('/progress/')).data,
  })

  useEffect(() => {
    if (error) toast.apiError(error, 'Could not load your watching history.')
  }, [error])

  const entries = progressEntries?.results ?? []

  // Hydrate each entry with the movie object (title/poster) by slug.
  const movieQueries = useQueries({
    queries: entries.map((e) => ({
      queryKey: ['movie', e.movie_slug],
      queryFn: () => fetchMovie(e.movie_slug),
      staleTime: 2 * 60_000,
    })),
  })
  const moviesBySlug = new Map<string, Movie | undefined>()
  entries.forEach((e, i) => moviesBySlug.set(e.movie_slug, movieQueries[i]?.data))

  const detailsLoading = entries.length > 0 && movieQueries.some((q) => q.isLoading)

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeading title="Continue Watching" />

      {error ? (
        <ErrorState
          message={getApiErrorMessage(error, 'Could not load your watching history.')}
          onRetry={refetch}
        />
      ) : (isLoading || detailsLoading) ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-lg bg-ink-elevated" aria-hidden />
          ))}
        </div>
      ) : null}

      {!error && !isLoading && !detailsLoading && entries.length === 0 && (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <History className="h-10 w-10 text-hint-white" aria-hidden />
          <p className="text-muted-white">
            Nothing in progress yet — start a movie and it will appear here, right where you left off.
          </p>
          <Button variant="secondary" onClick={() => navigate('/')}>
            Browse movies
          </Button>
        </div>
      )}

      {!error && entries.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((e) => {
            const movie = moviesBySlug.get(e.movie_slug)
            const pct = Math.min(100, Math.round(e.progress_percent))
            return (
              <Card key={e.id} interactive onClick={() => navigate(`/watch/${e.movie_slug}`)}>
                {/* Thumbnail with progress bar */}
                <div className="relative aspect-video overflow-hidden rounded-t-lg bg-ink-elevated">
                  {movie?.thumbnail_url ? (
                    <img src={movie.thumbnail_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-3xl font-extrabold text-hint-white">
                      {(movie?.title ?? e.movie_slug).charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" aria-hidden />
                  {/* Red progress rail */}
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/20">
                    <div
                      className="h-full bg-brand-red shadow-red-glow-sm"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {/* Resume overlay */}
                  <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 hover:opacity-100">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-red text-white shadow-red-glow">
                      <Play className="h-5 w-5 fill-white" aria-hidden />
                    </span>
                  </span>
                  <span className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                    {pct}%
                  </span>
                </div>

                <CardBody className="space-y-1">
                  <p className="truncate font-semibold text-white">{movie?.title ?? e.movie_slug}</p>
                  <p className="text-xs text-hint-white">
                    {pct >= 95 ? 'Watched' : `${pct}% complete`} · {formatTimeAgo(e.last_watched)}
                  </p>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}

      {!error && !isLoading && entries.length > 0 && (
        <p className="text-center text-xs text-hint-white">
          Tip: progress saves automatically while you watch.{' '}
          <Link to="/" className="text-brand-red hover:underline">
            Find something new →
          </Link>
        </p>
      )}
    </div>
  )
}
