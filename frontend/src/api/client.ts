import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'

/**
 * Axios instance for the Django REST API.
 *
 * Dev / Render static site: VITE_API_URL (see .env.local / render.yaml).
 * Vercel: same-origin /api/v1, proxied by vercel.json to the live API. This
 * keeps the refresh cookie first-party and avoids depending on a dashboard
 * environment variable that may point at an older backend.
 */
const configuredApiUrl = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1'
const isVercel = typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')
const apiBaseUrl = import.meta.env.PROD && isVercel ? '/api/v1' : configuredApiUrl

export const api = axios.create({
  baseURL: apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
})

/**
 * Django admin dashboard URL — API origin + /admin/.
 * Works in dev, on Render, and on Vercel (proxied API origin).
 */
const adminOrigin = import.meta.env.PROD && isVercel
  ? 'https://dusafilms-api.onrender.com'
  : String(api.defaults.baseURL ?? '').replace(/\/api\/v1\/?$/, '')
export const adminUrl = `${adminOrigin}/admin/`

const ACCESS_KEY = 'dusa_access_token'
const LEGACY_REFRESH_KEY = 'dusa_refresh_token'

/**
 * Phase 11: only the short-lived access token stays in localStorage.
 * The long-lived refresh token lives in an httpOnly cookie set by the API.
 */
export const COOKIE_AUTH_HEADERS: Record<string, string> = { 'X-Cookie-Auth': 'true' }

export const tokenStorage = {
  get access(): string | null {
    return localStorage.getItem(ACCESS_KEY)
  },
  set(access: string) {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.removeItem(LEGACY_REFRESH_KEY)
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(LEGACY_REFRESH_KEY)
  },
}

// Attach access token to every request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.access
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-refresh on 401 via the httpOnly cookie, then retry the original request once
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _cookieRetried?: boolean }
    if (!original || original._cookieRetried || error.response?.status !== 401) {
      return Promise.reject(error)
    }

    const url = original.url ?? ''
    if (url.includes('/auth/token/') || url.includes('/auth/register/')) {
      return Promise.reject(error)
    }

    original._cookieRetried = true
    try {
      const { data } = await axios.post<{ access: string }>(
        `${String(api.defaults.baseURL ?? '')}/auth/token/cookie/refresh/`,
        {},
        { withCredentials: true, headers: COOKIE_AUTH_HEADERS },
      )
      tokenStorage.set(data.access)
      original.headers.Authorization = `Bearer ${data.access}`
      return api(original)
    } catch {
      tokenStorage.clear()
    }
    return Promise.reject(error)
  },
)
