// TypeScript types matching backend/api/serializers.py (DRF)

export interface Category {
  id: number
  name: string
  slug: string
  image_url: string | null
  movies_count: number
  followers_count: number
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
  // detail-only fields
  download_link?: string | null
  related?: Movie[]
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

export interface User {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  is_staff: boolean
  avatar_url: string | null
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

/** DRF paginated response shape */
export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}
