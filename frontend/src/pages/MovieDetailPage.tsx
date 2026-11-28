import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play, Bookmark, Star, ArrowLeft, Send, Bell, BellOff, Download, Users } from 'lucide-react'
import {
  Button, Badge, ErrorState, MovieRow, DetailHeroSkeleton, Avatar, Textarea, Input, Label, toast,
} from '@/components/ui'
import { api } from '@/api/client'
import { fetchDownload } from '@/api/movies'
import { useAuthStore } from '@/store/authStore'
import { useMovie, useSimilar, useSubscribeCategory, useUnsubscribeCategory } from '@/hooks/useMovies'
import { useNotificationPreferences } from '@/hooks/useNotifications'
import { getApiErrorMessage } from '@/lib/apiErrors'
import { formatRating, formatTimeAgo } from '@/lib/utils'
import type { CastMember, Category, Comment, Paginated } from '@/types'

export default function MovieDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { data: movie, isLoading, error, refetch } = useMovie(slug)
  const similar = useSimilar(slug)

  if (isLoading) {
    return (
      <div className="animate-fade-in space-y-8">
        <DetailHeroSkeleton />
        <DetailHeroSkeleton />
      </div>
    )
  }

  if (error || !movie) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <ErrorState
          message={getApiErrorMessage(error, 'Movie not found.')}
          onRetry={error ? refetch : undefined}
          className="py-0"
        />
        <Button variant="secondary" onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Home
        </Button>
      </div>
    )
  }

  const year = new Date(movie.upload_time).getFullYear()

  return (
    <div className="animate-fade-in space-y-10 pb-8">
      {/* Backdrop */}
      <div className="relative -mx-4 -mt-8 overflow-hidden sm:-mx-6">
        <div className="relative aspect-[16/9] max-h-[460px] w-full bg-ink-surface">
          {(movie.hero_url ?? movie.backdrop_url ?? movie.thumbnail_url) && (
            <img
              src={movie.hero_url ?? movie.backdrop_url ?? movie.thumbnail_url ?? ''}
              alt=""
              className="h-full w-full object-cover object-top"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-black via-ink-black/50 to-transparent" aria-hidden />
        </div>
      </div>

      {/* Poster + meta */}
      <section className="grid gap-6 sm:grid-cols-[192px_1fr]">
        <div className="-mt-24 hidden sm:block">
          <div className="aspect-[2/3] overflow-hidden rounded-lg border border-ink-border bg-ink-surface shadow-card-hover">
            {movie.thumbnail_url ? (
              <img src={movie.thumbnail_url} alt={movie.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-5xl font-extrabold text-hint-white">
                {movie.title.charAt(0)}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{movie.title}</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-white">
            <span className="flex items-center gap-1 font-semibold text-rating-gold tabular-nums">
              <Star className="h-4 w-4 fill-rating-gold" aria-hidden />
              {formatRating(movie.average_rating)}
              <span className="ml-1 font-normal text-hint-white">({movie.ratings_count})</span>
            </span>
            <span className="tabular-nums">{movie.release_year ?? year}</span>
            {movie.maturity_rating && <Badge variant="outline">{movie.maturity_rating}</Badge>}
            {movie.duration_seconds ? <span>{formatDuration(movie.duration_seconds)}</span> : null}
            {movie.language && <span>{movie.language}</span>}
            {movie.category?.name && <Badge variant="genre">{movie.category.name}</Badge>}
            <span>{movie.comments_count} comments</span>
            {typeof movie.view_count === 'number' && movie.view_count > 0 && (
              <span className="tabular-nums">{movie.view_count.toLocaleString()} views</span>
            )}
            <span>{formatTimeAgo(movie.upload_time)}</span>
          </div>

          <p className="max-w-3xl leading-relaxed text-muted-white">{movie.description}</p>

          <GenreChips genres={genreObjects(movie.genres)} />

          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" onClick={() => navigate(`/watch/${movie.slug}`)}>
              <Play className="h-5 w-5 fill-white" aria-hidden /> Play now
            </Button>
            <WatchlistButton slug={movie.slug} title={movie.title} />
            <DownloadButton
              slug={movie.slug}
              title={movie.title}
              available={Boolean(
                movie.download_available ?? (movie.cloudinary_ready || movie.hls_url),
              )}
            />
          </div>
        </div>
      </section>

      {/* Phase 6: real cast/crew credits from the detail API */}
      <CastSection cast={movie.cast ?? []} />

      {/* More like this — genre-based `similar` endpoint, related fallback */}
      {(() => {
        const more = similar.data && similar.data.length > 0 ? similar.data : (movie.related ?? [])
        return more.length > 0 ? (
          <MovieRow
            title="More like this"
            movies={more}
            isLoading={similar.isLoading}
            error={similar.error}
            onRetry={similar.refetch}
          />
        ) : null
      })()}

      {/* Comments */}
      <CommentsSection movieId={movie.id} slug={movie.slug} />
    </div>
  )
}

/** Phase 6: horizontally scrollable cast/crew cards; hidden when no credits. */
function CastSection({ cast }: { cast: CastMember[] }) {
  if (cast.length === 0) return null

  return (
    <section aria-label="Cast and crew" className="space-y-4">
      <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
        <Users className="h-5 w-5 text-brand-red" aria-hidden /> Cast &amp; crew
      </h2>
      <ul className="flex gap-4 overflow-x-auto pb-2">
        {cast.map((member) => (
          <li
            key={member.person_id}
            className="flex w-32 shrink-0 flex-col items-center gap-2 text-center"
          >
            <Link
              to={`/people/${member.slug}`}
              aria-label={`View ${member.name}'s profile`}
              className="flex flex-col items-center gap-2 transition hover:opacity-80"
            >
              <Avatar src={member.photo_url} name={member.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-pure-white">{member.name}</p>
                <p className="text-xs text-hint-white">{member.role}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Wraps Link-badge styling inline (genre pill). */
function WatchlistButton({ slug, title }: { slug: string; title: string }) {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuthStore()
  const [inList, setInList] = useState(false)

  const toggle = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/watch-later/', { movie_slug: slug })
      return data as { detail: string; in_watchlist: boolean }
    },
    onSuccess: (data) => {
      setInList(data.in_watchlist)
      toast.success(data.detail)
    },
    onError: (error: unknown) => {
      if (!isAuthenticated || !user) {
        toast.info('Sign in to save movies to your watchlist.')
        navigate('/login')
      } else {
        toast.apiError(error, 'Could not update your watchlist.')
      }
    },
  })

  return (
    <Button size="lg" variant="secondary" onClick={() => toggle.mutate()} disabled={toggle.isPending}>
      <Bookmark className={inList ? 'h-5 w-5 fill-brand-red text-brand-red' : 'h-5 w-5'} aria-hidden />
      {inList ? 'In Watchlist' : 'Add to Watchlist'}
      <span className="sr-only">{title}</span>
    </Button>
  )
}

/** Requests a signed URL instead of opening the legacy link. */
function DownloadButton({
  slug, title, available,
}: {
  slug: string
  title: string
  available: boolean
}) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()

  const download = useMutation({
    mutationFn: () => fetchDownload(slug),
    onSuccess: (info) => {
      const link = document.createElement('a')
      link.href = info.download_url
      link.download = info.filename
      link.rel = 'noopener'
      document.body.appendChild(link)
      link.click()
      link.remove()
      toast.success('Download ready.')
    },
    onError: (error: unknown) => {
      const apiStatus = (error as { response?: { status?: number } }).response?.status
      if (apiStatus === 401 || apiStatus === 403) {
        toast.info('Sign in to download movies.')
        navigate('/login')
        return
      }
      toast.apiError(error, 'Download is not available right now.')
    },
  })

  if (!available) return null

  return (
    <Button
      size="lg"
      variant="ghost"
      onClick={() => {
        if (!isAuthenticated) {
          toast.info('Sign in to download movies.')
          navigate('/login')
          return
        }
        download.mutate()
      }}
      disabled={download.isPending}
    >
      <Download className="h-5 w-5" aria-hidden />
      {download.isPending ? 'Preparing…' : 'Download'}
      <span className="sr-only">{title}</span>
    </Button>
  )
}

function CommentsSection({ movieId, slug }: { movieId: number; slug: string }) {
  const queryClient = useQueryClient()
  const { isAuthenticated, user } = useAuthStore()
  const [text, setText] = useState('')
  const [guestName, setGuestName] = useState('')

  const { data: comments, isLoading } = useQuery({
    queryKey: ['comments', slug],
    queryFn: async () => {
      const { data } = await api.get(`/comments/`, { params: { movie: slug } })
      return data as Paginated<Comment>
    },
  })

  const addComment = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = { movie: movieId, text }
      if (!isAuthenticated || !user) payload.guest_name = guestName || 'Guest'
      const { data } = await api.post('/comments/', payload)
      return data as Comment
    },
    onSuccess: () => {
      setText('')
      setGuestName('')
      toast.success('Comment posted.')
      queryClient.invalidateQueries({ queryKey: ['comments', slug] })
    },
    onError: (error: unknown) => toast.apiError(error, 'Could not post your comment.'),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    addComment.mutate()
  }

  return (
    <section aria-label="Comments" className="space-y-6">
      <h2 className="text-xl font-bold tracking-tight">Comments</h2>

      <form onSubmit={submit} className="space-y-3 rounded-lg border border-ink-border bg-ink-surface p-4">
        {!isAuthenticated && (
          <div>
            <Label htmlFor="guest-name">Your name (optional)</Label>
            <Input
              id="guest-name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Guest"
              maxLength={50}
            />
          </div>
        )}
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Share your thoughts about this movie…"
          aria-label="Write a comment"
        />
        <Button type="submit" disabled={!text.trim() || addComment.isPending}>
          <Send className="h-4 w-4" aria-hidden /> Post comment
        </Button>
      </form>

      <ul className="space-y-4">
        {isLoading &&
          Array.from({ length: 2 }).map((_, i) => (
            <li key={i} className="h-20 animate-pulse rounded-lg bg-ink-elevated" aria-hidden />
          ))}
        {comments?.results.map((c) => (
          <li key={c.id} className="flex gap-3 rounded-lg border border-ink-border bg-ink-surface p-4">
            <Avatar src={c.avatar_url} name={c.username ?? c.guest_name ?? 'Guest'} />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm">
                <span className="font-semibold text-white">
                  {c.username ?? c.guest_name ?? 'Guest'}
                </span>
                <span className="ml-2 text-xs text-hint-white">{c.time_ago}</span>
              </p>
              <p className="text-sm leading-relaxed text-muted-white">{c.text}</p>
            </div>
          </li>
        ))}
        {comments && comments.results.length === 0 && !isLoading && (
          <li className="py-8 text-center text-muted-white">
            No comments yet — be the first!
          </li>
        )}
      </ul>
    </section>
  )
}

/** Detail serializer nests full Category objects; list payloads use names. */
function genreObjects(genres: Array<string | Category> | undefined): Category[] {
  if (!genres) return []
  return genres.filter((g): g is Category => typeof g === 'object' && g !== null)
}

/**
 * Genre pills that double as subscribe toggles. Signed-in viewers start from
 * their saved notification preferences instead of assuming every genre is off.
 */
function GenreChips({ genres }: { genres: Category[] }) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()
  const subscribe = useSubscribeCategory()
  const unsubscribe = useUnsubscribeCategory()
  const preferences = useNotificationPreferences(isAuthenticated)
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})
  const followedSlugs = useMemo(
    () => new Set((preferences.data ?? []).map((pref) => pref.category_slug)),
    [preferences.data],
  )

  if (genres.length === 0) return null

  const toggle = (genre: Category) => {
    if (!isAuthenticated) {
      toast.info('Sign in to follow genres.')
      navigate('/login')
      return
    }
    const isOn = genre.slug in overrides
      ? overrides[genre.slug]
      : followedSlugs.has(genre.slug)
    const mutation = isOn ? unsubscribe : subscribe
    mutation.mutate(genre.slug, {
      onSuccess: (data) => {
        setOverrides((prev) => ({ ...prev, [genre.slug]: data.subscribed }))
        toast.success(data.detail)
      },
      onError: (error: unknown) => toast.apiError(error, 'Could not update your genre subscription.'),
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Genres">
      {genres.map((genre) => {
        const isOn = genre.slug in overrides
          ? overrides[genre.slug]
          : followedSlugs.has(genre.slug)
        return (
          <button
            key={genre.id}
            type="button"
            onClick={() => toggle(genre)}
            aria-pressed={isOn}
            aria-label={isOn ? `Unfollow ${genre.name}` : `Follow ${genre.name}`}
            className={
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ' +
              (isOn
                ? 'border-brand-red bg-brand-red/15 text-brand-red'
                : 'border-ink-border bg-ink-elevated text-muted-white hover:text-pure-white')
            }
          >
            {isOn ? <BellOff className="h-3.5 w-3.5" aria-hidden /> : <Bell className="h-3.5 w-3.5" aria-hidden />}
            {genre.name}
          </button>
        )
      })}
    </div>
  )
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.round((seconds % 3600) / 60)
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}
