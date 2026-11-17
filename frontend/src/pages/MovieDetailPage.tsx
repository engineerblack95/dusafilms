import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play, Bookmark, Star, ArrowLeft, Send } from 'lucide-react'
import {
  Button, Badge, MovieRow, DetailHeroSkeleton, Avatar, Textarea, Input, Label, toast,
} from '@/components/ui'
import { api } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import { useMovie } from '@/hooks/useMovies'
import { formatRating, formatTimeAgo } from '@/lib/utils'
import type { Comment, Paginated } from '@/types'

export default function MovieDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { data: movie, isLoading, isError } = useMovie(slug)

  if (isLoading) {
    return (
      <div className="animate-fade-in space-y-8">
        <DetailHeroSkeleton />
        <DetailHeroSkeleton />
      </div>
    )
  }

  if (isError || !movie) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <p className="text-2xl font-bold">Movie not found</p>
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
          {movie.thumbnail_url && (
            <img src={movie.thumbnail_url} alt="" className="h-full w-full object-cover object-top" />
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
            <span className="tabular-nums">{year}</span>
            {movie.category?.name && <Badge variant="genre">{movie.category.name}</Badge>}
            <span>{movie.comments_count} comments</span>
            <span>{formatTimeAgo(movie.upload_time)}</span>
          </div>

          <p className="max-w-3xl leading-relaxed text-muted-white">{movie.description}</p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" onClick={() => navigate(`/watch/${movie.slug}`)}>
              <Play className="h-5 w-5 fill-white" aria-hidden /> Play now
            </Button>
            <WatchlistButton slug={movie.slug} title={movie.title} />
            {movie.download_link && (
              <Button
                size="lg"
                variant="ghost"
                onClick={() => window.open(movie.download_link ?? '', '_blank')}
              >
                Download
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* More like this */}
      {movie.related && movie.related.length > 0 && (
        <MovieRow title="More like this" movies={movie.related} isLoading={false} />
      )}

      {/* Comments */}
      <CommentsSection movieId={movie.id} slug={movie.slug} />
    </div>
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
    onError: () => {
      if (!isAuthenticated || !user) {
        toast.info('Sign in to save movies to your watchlist.')
        navigate('/login')
      } else {
        toast.error('Could not update your watchlist.')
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
    onError: () => toast.error('Could not post your comment.'),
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
