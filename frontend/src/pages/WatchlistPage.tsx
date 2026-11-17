import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Bookmark } from 'lucide-react'
import { Button, MovieGrid, SectionHeading, toast } from '@/components/ui'
import { api } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import type { Movie, Paginated, WatchLaterEntry } from '@/types'

export default function WatchlistPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()

  // ProtectedRoute guarantees auth here
  const { data, isLoading, isError } = useQuery({
    queryKey: ['watch-later'],
    queryFn: async () => {
      const { data: page } = await api.get<Paginated<WatchLaterEntry>>('/watch-later/')
      return page
    },
  })

  useEffect(() => {
    if (isError) toast.error('Could not load your watchlist.')
  }, [isError])

  const movies: Movie[] = data?.results.map((entry) => entry.movie) ?? []

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeading
        title={`Watchlist${user ? ` · ${user.first_name || user.username}` : ''}`}
      />
      {isError && <p className="text-center text-brand-red">Could not load your watchlist.</p>}
      <MovieGrid movies={movies} isLoading={isLoading} emptyMessage="Your watchlist is empty — add movies from any title page." />
      {!isLoading && movies.length === 0 && (
        <div className="text-center">
          <Button variant="secondary" onClick={() => navigate('/movies')}>
            <Bookmark className="h-4 w-4" aria-hidden /> Browse movies
          </Button>
        </div>
      )}
    </div>
  )
}
