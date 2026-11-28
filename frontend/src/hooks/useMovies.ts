import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchMovie, fetchMovieRow, fetchMovies, fetchCategories, fetchCatalogFacets,
  fetchContinueWatching, fetchSimilar, searchMovies, fetchStream,
  fetchTeam, fetchAnnouncements, subscribeCategory, unsubscribeCategory,
  trackMovieView,
} from '@/api/movies'
import { useAuthStore } from '@/store/authStore'
import type { Announcement, CatalogFacets, Movie, Paginated, TeamMember } from '@/types'

const ROW_STALE = 2 * 60_000

export function useMovieRow(row: 'trending' | 'new_releases' | 'top_rated' | 'featured') {
  return useQuery({
    queryKey: ['movie-row', row],
    queryFn: () => fetchMovieRow(row),
    staleTime: ROW_STALE,
  })
}

export function useFeatured() {
  return useMovieRow('featured')
}

export function useMovies(params: Record<string, string | number> = {}) {
  return useQuery({
    queryKey: ['movies', params],
    queryFn: () => fetchMovies(params),
    staleTime: ROW_STALE,
  })
}

/** Phase 4: paged catalog grid. Filters are part of the query key. */
export function useMovieCatalog(params: Record<string, string | number> = {}) {
  return useInfiniteQuery({
    queryKey: ['movie-catalog', params],
    queryFn: ({ pageParam }) => fetchMovies({ ...params, page: pageParam as number }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => (
      lastPage.next ? pages.length + 1 : undefined
    ),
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

/** Postgres full-text search (title/description/category) with additive filters. */
export function useFullTextSearch(
  q: string,
  filters: Record<string, string | number> = {},
) {
  const term = q.trim()
  return useQuery({
    queryKey: ['movie-search', term, filters],
    queryFn: () => searchMovies(term, filters),
    enabled: term.length > 0,
    staleTime: 60_000,
  })
}

/** Up to 12 movies sharing a genre with `slug`. */
export function useSimilar(slug: string | undefined) {
  return useQuery({
    queryKey: ['movie-similar', slug],
    queryFn: () => fetchSimilar(slug as string),
    enabled: !!slug,
    staleTime: ROW_STALE,
  })
}

/** Watermarked playback info; only fetched for signed-in users. */
export function useStream(slug: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['movie-stream', slug],
    queryFn: () => fetchStream(slug as string),
    enabled: !!slug && enabled,
    staleTime: 0,
    retry: 1,
  })
}

/** Resume row for signed-in users (no request when logged out). */
export function useContinueWatching() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return useQuery({
    queryKey: ['continue-watching'],
    queryFn: fetchContinueWatching,
    enabled: isAuthenticated,
    staleTime: 60_000,
  })
}

/** POST /movies/{slug}/view/ once per player session. */
export function useTrackMovieView() {
  return useMutation({
    mutationFn: (slug: string) => trackMovieView(slug),
  })
}

export function useSubscribeCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (slug: string) => subscribeCategory(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] })
    },
  })
}

export function useUnsubscribeCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (slug: string) => unsubscribeCategory(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] })
    },
  })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  })
}

export function useCatalogFacets() {
  return useQuery<CatalogFacets>({
    queryKey: ['catalog-facets'],
    queryFn: fetchCatalogFacets,
    staleTime: 10 * 60_000,
  })
}

export function useTeam() {
  return useQuery<TeamMember[]>({
    queryKey: ['team'],
    queryFn: fetchTeam,
    staleTime: 30 * 60_000,
  })
}

export function useAnnouncements() {
  return useQuery<Announcement[]>({
    queryKey: ['announcements'],
    queryFn: fetchAnnouncements,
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
