/**
 * Cloudinary URL helpers.
 *
 * The backend serializes ready-made image URLs (thumbnail_url / backdrop_url).
 * These helpers exist for the cases where the SPA only knows a public id
 * (e.g. upload previews) and for playback URLs that must carry the DusaFilms
 * watermark transform.
 *
 * The watermark transform mirrors backend settings.WATERMARK_TRANSFORM:
 *   l_dusafilms:watermark,g_south_east,x_40,y_40,o_40,w_180
 */

type EnvRecord = Record<string, string | undefined>
const env = import.meta.env as unknown as EnvRecord

export const WATERMARK_TRANSFORM =
  env.VITE_WATERMARK_TRANSFORM ??
  'l_dusafilms:watermark,g_south_east,x_40,y_40,o_40,w_180'

export interface ImageOptions {
  width?: number
  height?: number
  crop?: 'fill' | 'fit' | 'scale' | 'limit'
  gravity?: 'auto' | 'face' | 'center' | 'north' | 'south' | 'east' | 'west'
  quality?: string | number
  format?: string
}

export interface VideoOptions {
  /** Bake the DusaFilms watermark into the derivative (default true). */
  watermark?: boolean
  format?: string
  /** Additional raw Cloudinary transform segment, e.g. "sp_auto". */
  transform?: string
}

const ABSOLUTE_URL = /^https?:\/\//i

function isAbsoluteUrl(value: string): boolean {
  return ABSOLUTE_URL.test(value)
}

/** Read the cloud name from env, or derive it from a Cloudinary URL. */
function resolveCloudName(source?: string): string | null {
  const configured = env.VITE_CLOUDINARY_CLOUD_NAME
  if (configured) return configured

  const candidate = source && isAbsoluteUrl(source) ? source : ''
  const match = candidate.match(/res\.cloudinary\.com\/([^/]+)\//i)
  return match ? match[1] : null
}

/**
 * Insert a transform segment right after `/upload/` (or `/video/upload/`).
 * Chained transforms are valid Cloudinary syntax, so this never destroys an
 * existing transformation on the URL.
 */
function injectTransform(url: string, transform: string): string {
  if (!transform) return url
  if (url.includes(`/${transform}/`)) return url

  const uploadMarker = /\/upload\//i
  if (uploadMarker.test(url)) {
    return url.replace(uploadMarker, `/upload/${transform}/`)
  }
  return url
}

/** Build an optimized image URL from a Cloudinary public id or full URL. */
export function buildImageUrl(publicId: string | null | undefined, options: ImageOptions = {}): string | null {
  if (!publicId) return null

  const transformParts: string[] = []
  if (options.width) transformParts.push(`w_${options.width}`)
  if (options.height) transformParts.push(`h_${options.height}`)
  if (options.crop) transformParts.push(`c_${options.crop}`)
  if (options.gravity) transformParts.push(`g_${options.gravity}`)
  transformParts.push(`q_${options.quality ?? 'auto'}`)
  transformParts.push(`f_${options.format ?? 'auto'}`)
  const transform = transformParts.join(',')

  if (isAbsoluteUrl(publicId)) return injectTransform(publicId, transform)

  const cloud = resolveCloudName()
  if (!cloud) return publicId
  return `https://res.cloudinary.com/${cloud}/image/upload/${transform}/${publicId.replace(/^\/+/, '')}`
}

/**
 * Build a playback URL from a Cloudinary public id or full URL.
 * The watermark is appended unless explicitly disabled. The raw master URL is
 * never constructed here — only a transformed derivative.
 */
export function buildVideoUrl(publicId: string | null | undefined, options: VideoOptions = {}): string | null {
  if (!publicId) return null

  const { watermark = true, format = 'mp4', transform } = options
  const segments: string[] = []
  if (transform) segments.push(transform)
  if (watermark) segments.push(WATERMARK_TRANSFORM)
  const transformSegment = segments.join('/')

  if (isAbsoluteUrl(publicId)) return injectTransform(publicId, transformSegment)

  const cloud = resolveCloudName(publicId)
  if (!cloud) return publicId

  const cleanId = publicId.replace(/^\/+/, '')
  const hasExtension = /\.[a-z0-9]{2,5}$/i.test(cleanId)
  const idWithExtension = hasExtension ? cleanId : `${cleanId}.${format}`

  const prefix = transformSegment ? `${transformSegment}/` : ''
  return `https://res.cloudinary.com/${cloud}/video/upload/${prefix}${idWithExtension}`
}

/** Add the watermark transform to an existing HLS/MP4 URL. */
export function withWatermark(url: string | null | undefined): string | null {
  if (!url) return null
  return injectTransform(url, WATERMARK_TRANSFORM)
}
