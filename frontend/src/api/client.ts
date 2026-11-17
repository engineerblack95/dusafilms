import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'

/**
 * Axios instance for the Django REST API.
 * Base URL from env: VITE_API_URL (see .env.local)
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

/**
 * Django admin dashboard URL — same origin as the API + /admin/.
 * Works in dev (127.0.0.1:8000/admin/) and in production (Render URL/admin/).
 */
export const adminUrl = `${String(api.defaults.baseURL ?? '').replace(/\/api\/v1\/?$/, '')}/admin/`

const ACCESS_KEY = 'dusa_access_token'
const REFRESH_KEY = 'dusa_refresh_token'

// NOTE (security tradeoff): tokens are stored in localStorage for simplicity
// at this stage. XSS risk exists; plan to move refresh token to an httpOnly
// cookie in a later hardening pass.

export const tokenStorage = {
  get access(): string | null {
    return localStorage.getItem(ACCESS_KEY)
  },
  get refresh(): string | null {
    return localStorage.getItem(REFRESH_KEY)
  },
  set(access: string, refresh: string) {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

// Attach access token to every request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.access
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Auto-refresh on 401, then retry the original request once
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retried?: boolean }
    if (error.response?.status === 401 && !original._retried && tokenStorage.refresh) {
      original._retried = true
      try {
        const { data } = await axios.post(
          `${api.defaults.baseURL}/auth/token/refresh/`,
          { refresh: tokenStorage.refresh },
        )
        tokenStorage.set(data.access, data.refresh ?? tokenStorage.refresh)
        original.headers.Authorization = `Bearer ${data.access}`
        return api(original)
      } catch {
        tokenStorage.clear()
      }
    }
    return Promise.reject(error)
  },
)
