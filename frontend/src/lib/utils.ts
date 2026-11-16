/** Small utilities shared across the app. */

/** Join class names (tiny clsx replacement). */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}

/** IMDb-style gold badge text: "8.4" or "N/A". */
export function formatRating(rating: number): string {
  return rating > 0 ? rating.toFixed(1) : 'N/A'
}

/** "2h 14m" style runtime-ish formatting is not in the API; this formats time_ago fallbacks. */
export function formatTimeAgo(iso: string): string {
  const then = new Date(iso).getTime()
  const mins = Math.max(1, Math.round((Date.now() - then) / 60000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}
