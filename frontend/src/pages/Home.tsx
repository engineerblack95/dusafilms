import { useNavigate } from 'react-router-dom'
import { Play, Bookmark, Star, Clapperboard } from 'lucide-react'
import { Button, MovieRow, toast } from '@/components/ui'
import { api } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import { useMovieRow, useFeatured, useContinueWatching, pickHero } from '@/hooks/useMovies'
import { formatRating } from '@/lib/utils'

export default function Home() {
  const trending = useMovieRow('trending')
  const newReleases = useMovieRow('new_releases')
  const topRated = useMovieRow('top_rated')
  const featured = useFeatured()
  const continueWatching = useContinueWatching()

  const hero = pickHero([featured.data, topRated.data, newReleases.data, trending.data])
  const continueMovies = continueWatching.data?.results.map((entry) => entry.movie)

  return (
    <div className="animate-fade-in space-y-10">
      <Hero movie={hero} />
      {(continueMovies && continueMovies.length > 0) || continueWatching.isError ? (
        <MovieRow
          title="Continue Watching"
          movies={continueMovies ?? []}
          isLoading={continueWatching.isLoading}
          error={continueWatching.error}
          onRetry={continueWatching.refetch}
        />
      ) : null}
      {(featured.data && featured.data.results.length > 0) || featured.isError ? (
        <MovieRow
          title="Featured"
          movies={featured.data?.results ?? []}
          isLoading={featured.isLoading}
          error={featured.error}
          onRetry={featured.refetch}
        />
      ) : null}
      <MovieRow
        title="Trending Now"
        movies={trending.data?.results}
        isLoading={trending.isLoading}
        error={trending.error}
        onRetry={trending.refetch}
      />
      <MovieRow
        title="New Releases"
        movies={newReleases.data?.results}
        isLoading={newReleases.isLoading}
        error={newReleases.error}
        onRetry={newReleases.refetch}
      />
      <MovieRow
        title="Top Rated"
        movies={topRated.data?.results}
        isLoading={topRated.isLoading}
        error={topRated.error}
        onRetry={topRated.refetch}
      />
    </div>
  )
}

function Hero({ movie }: { movie: ReturnType<typeof pickHero> }) {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuthStore()

  if (!movie) {
    // Empty-DB or slow first load: branded placeholder instead of a blank screen
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-lg border border-ink-border bg-gradient-to-b from-ink-surface to-ink-black p-10 text-center">
        <Clapperboard className="h-12 w-12 text-brand-red" aria-hidden />
        <p className="text-2xl font-bold">Welcome to Dusafilms</p>
        <p className="max-w-md text-muted-white">
          No movies yet — add your first film in the admin panel and it will premiere right here.
        </p>
        <Button variant="secondary" onClick={() => navigate('/admin')}>
          <Clapperboard className="h-4 w-4" aria-hidden /> Go to Admin
        </Button>
      </div>
    )
  }

  const year = new Date(movie.upload_time).getFullYear()

  const addToWatchlist = async () => {
    if (!isAuthenticated || !user) {
      toast.info('Sign in to save movies to your watchlist.')
      navigate('/login')
      return
    }
    try {
      const { data } = await api.post('/watch-later/', { movie_slug: movie.slug })
      toast.success(data.detail)
    } catch (error) {
      toast.apiError(error, 'Could not update your watchlist.')
    }
  }

  return (
    <section className="relative overflow-hidden rounded-lg" aria-label="Featured movie">
      {/* Phase 12: dedicated backdrop with thumbnail fallback via hero_url */}
      <div className="relative aspect-[16/9] max-h-[520px] w-full overflow-hidden bg-ink-surface sm:aspect-video">
        {movie.hero_url && (
          <img
            src={movie.hero_url}
            alt=""
            className="h-full w-full object-cover object-top"
          />
        )}
        {/* Cinematic black gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-black via-ink-black/40 to-transparent" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-black/80 via-transparent to-transparent" aria-hidden />
      </div>

      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
        <div className="max-w-xl space-y-3">
          {movie.category?.name && (
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-red">
              {movie.category.name}
            </p>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{movie.title}</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-white">
            <span className="flex items-center gap-1 font-semibold text-rating-gold tabular-nums">
              <Star className="h-4 w-4 fill-rating-gold" aria-hidden />
              {formatRating(movie.average_rating)}
            </span>
            <span className="tabular-nums">{year}</span>
            <span>{movie.ratings_count} ratings</span>
          </div>
          <p className="line-clamp-3 text-sm text-muted-white sm:text-base">{movie.description}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button size="lg" onClick={() => navigate(`/watch/${movie.slug}`)}>
              <Play className="h-5 w-5 fill-white" aria-hidden /> Play
            </Button>
            <Button size="lg" variant="secondary" onClick={addToWatchlist}>
              <Bookmark className="h-5 w-5" aria-hidden /> Add to Watchlist
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
