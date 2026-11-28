import axios from 'axios'
import { api } from './client'
import type {
  Movie, Paginated, Category, CatalogFacets, TeamMember, Announcement,
  ContactMessage, ContinueWatchingEntry,
} from '@/types'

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
  row: 'trending' | 'new_releases' | 'top_rated' | 'featured',
  params: Record<string, string | number> = {},
): Promise<Paginated<Movie>> {
  const { data } = await api.get(`/movies/${row}/`, { params })
  return data
}

/** Postgres full-text search — GET /movies/search/?q=&category__slug=&ordering= */
export async function searchMovies(
  q: string,
  params: Record<string, string | number> = {},
): Promise<Paginated<Movie>> {
  const { data } = await api.get('/movies/search/', { params: { q, ...params } })
  return data
}

/** GET /movies/{slug}/similar/ — plain array of up to 12 movies. */
export async function fetchSimilar(slug: string): Promise<Movie[]> {
  const { data } = await api.get(`/movies/${slug}/similar/`)
  return unwrapList<Movie>(data)
}

/** GET /movies/continue-watching/ — JWT required. */
export async function fetchContinueWatching(): Promise<Paginated<ContinueWatchingEntry>> {
  const { data } = await api.get('/movies/continue-watching/')
  return data
}

/** POST /movies/{slug}/view/ — atomic view counter. */
export async function trackMovieView(slug: string): Promise<{ view_count: number }> {
  const { data } = await api.post(`/movies/${slug}/view/`)
  return data
}

export interface SubscriptionResponse {
  detail: string
  subscribed: boolean
  followers_count: number
}

export interface StreamSubtitle {
  src: string
  label: string
  srclang: string
  default?: boolean
}

export interface StreamInfo {
  /** Watermarked HLS derivative, or null when the movie has no Cloudinary master. */
  hls_url: string | null
  /** External archive-style fallback (never a Cloudinary master). */
  video_url: string | null
  watermark_transform: string
  subtitles: StreamSubtitle[]
  duration_seconds: number
  resume_position: number
  progress_percent: number
}

/** GET /movies/{slug}/stream/ — JWT required. */
export async function fetchStream(slug: string): Promise<StreamInfo> {
  const { data } = await api.get(`/movies/${slug}/stream/`)
  return data
}

export interface DownloadInfo {
  /** Signed Cloudinary URL (expiring when supported) with the watermark baked in. */
  download_url: string
  filename: string
  expires_in: number
  watermark_transform: string
}

/** GET /movies/{slug}/download/ — JWT required. */
export async function fetchDownload(slug: string): Promise<DownloadInfo> {
  const { data } = await api.get(`/movies/${slug}/download/`)
  return data
}

/**
 * Persist playback progress. The backend exposes PATCH on the collection
 * (Phase 2); fall back to the original POST if a stale deployment answers 405.
 */
export async function saveWatchProgress(slug: string, progressPercent: number): Promise<void> {
  const payload = { movie_slug: slug, progress_percent: progressPercent }
  try {
    await api.patch('/progress/', payload)
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 405) {
      await api.post('/progress/', payload)
      return
    }
    throw error
  }
}

/** POST /categories/{slug}/subscribe/ — JWT required. */
export async function subscribeCategory(slug: string): Promise<SubscriptionResponse> {
  const { data } = await api.post(`/categories/${slug}/subscribe/`)
  return data
}

/** DELETE /categories/{slug}/unsubscribe/ — JWT required. */
export async function unsubscribeCategory(slug: string): Promise<SubscriptionResponse> {
  const { data } = await api.delete(`/categories/${slug}/unsubscribe/`)
  return data
}

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await api.get('/categories/')
  return unwrapList<Category>(data)
}

/** GET /catalog/facets/ — public filter choices from published movies. */
export async function fetchCatalogFacets(): Promise<CatalogFacets> {
  const { data } = await api.get('/catalog/facets/')
  return data
}

export async function fetchTeam(): Promise<TeamMember[]> {
  const { data } = await api.get('/team/')
  return unwrapList<TeamMember>(data)
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  const { data } = await api.get('/announcements/')
  return unwrapList<Announcement>(data)
}

/** POST /contact/ — public contact form. */
export async function sendContactMessage(payload: {
  name: string
  email: string
  message: string
}): Promise<ContactMessage> {
  const { data } = await api.post('/contact/', payload)
  return data
}
