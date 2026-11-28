// TypeScript types matching backend/api/serializers.py (DRF)

export interface Category {
  id: number
  name: string
  slug: string
  image_url: string | null
  /** Phase 1 serializer alias of image_url. */
  image?: string | null
  movies_count: number
  followers_count: number
}

/** Phase 6: a nested cast/crew credit from the movie detail API. */
export interface CastMember {
  /** Person primary key (also exposed as `id` for compatibility). */
  person_id: number
  id: number
  slug: string
  name: string
  /** Display role: the character when present, otherwise the credit role. */
  role: string
  character: string
  order: number
  photo_url: string | null
}

/** Phase 8: public person record from GET /people/. */
export interface PersonSummary {
  id: number
  slug: string
  name: string
  photo_url: string | null
}

/** Phase 8: one published movie credit on a person profile. */
export interface PersonCredit {
  movie_id: number
  slug: string
  title: string
  thumbnail_url: string | null
  /** Display role: the character when present, otherwise the job. */
  role: string
  job: string
  character: string
  order: number
}

/** Phase 8: GET /people/{slug}/ — profile with published credits. */
export interface PersonDetail extends PersonSummary {
  bio: string
  credits: PersonCredit[]
}

export interface Movie {
  id: number
  title: string
  slug: string
  description: string
  category: Category
  thumbnail_url: string | null
  video_url: string | null
  upload_time: string
  time_ago: string
  average_rating: number
  ratings_count: number
  comments_count: number
  // Phase 1 additive fields (list serializer)
  backdrop_url?: string | null
  /** Phase 12: backdrop first, thumbnail fallback — the preferred hero image. */
  hero_url?: string | null
  duration_seconds?: number
  release_year?: number | null
  maturity_rating?: string
  language?: string
  country?: string
  view_count?: number
  is_featured?: boolean
  is_published?: boolean
  /** Names in list payloads, nested Category objects in detail payloads. */
  genres?: Array<string | Category>
  categories?: string[]
  cloudinary_ready?: boolean
  // detail-only fields
  /** Legacy URL retained by the API; the UI must never open this directly. */
  download_link?: string | null
  /** /api/v1/movies/{slug}/download/ — signed, watermarked downloads. */
  download_endpoint?: string | null
  download_available?: boolean
  hls_url?: string | null
  trailer_url?: string | null
  cast?: CastMember[]
  related?: Movie[]
  related_movies?: Movie[]
}

/** Phase 18: filter choices derived from every published title. */
export interface CatalogFacets {
  languages: string[]
  maturity_ratings: string[]
  years: number[]
}

export interface Reply {
  id: number
  username: string | null
  guest_name: string | null
  text: string
  created_at: string
  time_ago: string
  likes_count: number
  avatar_url: string | null
}

export interface Comment {
  id: number
  movie: number
  username: string | null
  guest_name: string | null
  text: string
  created_at: string
  time_ago: string
  likes_count: number
  replies_count: number
  replies: Reply[]
  avatar_url: string | null
}

export interface Announcement {
  id: number
  title: string
  message: string
  created_by: string
  created_at: string
}

export interface TeamMember {
  id: number
  name: string
  role: string
  display_role: string
  bio: string
  photo_url: string | null
  email: string | null
  phone: string | null
  whatsapp: string | null
  linkedin: string | null
  display_order: number
}

export interface ContactMessage {
  id: number
  name: string
  email: string
  message: string
  created_at: string
}

export interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  is_staff: boolean
  avatar_url: string | null
}

/** Phase 5: PATCH /auth/settings/ accepts only these editable fields. */
export interface UserSettingsPayload {
  username?: string
  email?: string
  first_name?: string
  last_name?: string
}

/** Phase 5: POST /auth/password/ payload. */
export interface PasswordChangePayload {
  current_password: string
  new_password: string
  new_password2: string
}

/** Phase 7: POST /auth/password/reset/request/ payload. */
export interface PasswordResetRequestPayload {
  email: string
}

/** Phase 7: POST /auth/password/reset/confirm/ payload. */
export interface PasswordResetConfirmPayload {
  uid: string
  token: string
  new_password: string
  new_password2: string
}

export interface WatchLaterEntry {
  id: number
  movie: Movie
  added_at: string
}

export interface WatchProgressEntry {
  id: number
  movie: number
  movie_slug: string
  progress_percent: number
  last_watched: string
}

/** Phase 1: /movies/continue-watching/ returns the full movie card. */
export interface ContinueWatchingEntry {
  id: number
  movie: Movie
  progress_percent: number
  last_watched: string
}

/** Phase 9: one entry from GET /notifications/. */
export interface NotificationLogEntry {
  id: number
  notification_type: string
  status: string
  sent_at: string
  movie_title: string | null
  movie_slug: string | null
  category_name: string | null
  category_slug: string | null
}

/** Phase 9: a followed category's email toggle. */
export interface NotificationPreference {
  id: number
  category_slug: string
  category_name: string
  receive_emails: boolean
  followed_at: string
}

/** DRF paginated response shape */
export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}
