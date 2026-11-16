import { useQuery } from '@tanstack/react-query'
import { fetchMovie, fetchMovieRow, fetchMovies, fetchCategories } from '@/api/movies'
import type { Movie, Paginated } from '@/types'

const ROW_STALE = 2 * 60_000

export function useMovieRow(row: 'trending' | 'new_releases' | 'top_rated') {
  return useQuery({
    queryKey: ['movie-row', row],
    queryFn: () => fetchMovieRow(row),
    staleTime: ROW_STALE,
  })
}

export function useMovies(params: Record<string, string | number> = {}) {
  return useQuery({
    queryKey: ['movies', params],
    queryFn: () => fetchMovies(params),
    staleTime: ROW_STALE,
  })
}

export function useMovie(slug: string | undefined) {
  return useQuery({
    queryKey: ['movie', slug],
    queryFn: () => fetchMovie(slug as string),
    enabled: !!slug,
  })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  })
}

/** Pick the best hero movie: highest-rated recent title. */
export function pickHero(rows: Array<Paginated<Movie> | undefined>): Movie | undefined {
  for (const row of rows) {
    const best = row?.results.find((m) => m.video_url)
    if (best) return best
  }
  return undefined
}
