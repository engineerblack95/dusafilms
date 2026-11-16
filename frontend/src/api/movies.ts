import { api } from './client'
import type { Movie, Paginated, Category, TeamMember, Announcement } from '@/types'

/** Typed fetchers used by TanStack Query hooks. */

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
  return data
}

export async function fetchTeam(): Promise<TeamMember[]> {
  const { data } = await api.get('/team/')
  return data
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  const { data } = await api.get('/announcements/')
  return data
}
