import { api } from './client'
import type { Movie, Paginated, Category, TeamMember, Announcement } from '@/types'

/** Typed fetchers used by TanStack Query hooks. */

/**
 * DRF paginates every list endpoint (global PageNumberPagination), so all
 * list responses arrive as {count, next, previous, results}. This helper
 * returns the array inside — and tolerates endpoints that return a bare
 * array (future changes to pagination settings won't break the UI).
 */
function unwrapList<T>(data: Paginated<T> | T[]): T[] {
  if (Array.isArray(data)) return data
  return (data as Paginated<T>).results ?? []
}

export async function fetchMovies(params: Record<string, string | number> = {}): Promise<Paginated<Movie>> {
  const { data } = await api.get('/movies/', { params })
  return data
}

export async function fetchMovie(slug: string): Promise<Movie> {
  const { data } = await api.get(`/movies/${slug}/`)
  return data
}

export async function fetchMovieRow(
  row: 'trending' | 'new_releases' | 'top_rated',
  params: Record<string, string | number> = {},
): Promise<Paginated<Movie>> {
  const { data } = await api.get(`/movies/${row}/`, { params })
  return data
}

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await api.get('/categories/')
  return unwrapList<Category>(data)
}

export async function fetchTeam(): Promise<TeamMember[]> {
  const { data } = await api.get('/team/')
  return unwrapList<TeamMember>(data)
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  const { data } = await api.get('/announcements/')
  return unwrapList<Announcement>(data)
}
