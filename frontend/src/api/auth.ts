import { api, tokenStorage, COOKIE_AUTH_HEADERS } from './client'
import type {
  PasswordChangePayload,
  PasswordResetConfirmPayload,
  PasswordResetRequestPayload,
  User,
  UserSettingsPayload,
} from '@/types'

/**
 * Auth endpoints (JWT, SimpleJWT on the backend):
 *   POST /auth/token/cookie/       { username, password } -> { access } + httpOnly cookie
 *   POST /auth/token/cookie/refresh/                     -> { access }
 *   POST /auth/token/cookie/logout/                      -> clears cookie
 *   POST /auth/register/           { username, email, password, ... } -> user
 *   GET  /auth/me/                 -> current user (requires access token)
 */
export interface AccessTokenResponse {
  access: string
}

/** Legacy token shape is still accepted by existing callers. */
export interface TokenResponse extends AccessTokenResponse {
  refresh?: string
}

const cookieOptions = {
  withCredentials: true,
  headers: COOKIE_AUTH_HEADERS,
}

export async function fetchMe(): Promise<User> {
  const { data } = await api.get<User>('/auth/me/')
  return data
}

/** Phase 5: PATCH /auth/settings/ — returns the fresh, safe user shape. */
export async function updateSettings(payload: UserSettingsPayload): Promise<User> {
  const { data } = await api.patch<User>('/auth/settings/', payload)
  return data
}

/** Phase 5: POST /auth/password/ — current password is verified server-side. */
export async function changePassword(payload: PasswordChangePayload): Promise<void> {
  await api.post('/auth/password/', payload)
}

/** Phase 7: request a reset link (the API never reveals account existence). */
export async function requestPasswordReset(payload: PasswordResetRequestPayload): Promise<void> {
  await api.post('/auth/password/reset/request/', payload)
}

/** Phase 7: confirm a reset link and set a new password. */
export async function confirmPasswordReset(payload: PasswordResetConfirmPayload): Promise<void> {
  await api.post('/auth/password/reset/confirm/', payload)
}

/** Exchange credentials for an access token; the refresh token stays httpOnly. */
export async function login(username: string, password: string): Promise<{ tokens: AccessTokenResponse; user: User }> {
  const { data } = await api.post<AccessTokenResponse>(
    '/auth/token/cookie/',
    { username, password },
    {
      withCredentials: true,
      headers: { ...COOKIE_AUTH_HEADERS, 'Content-Type': 'application/json' },
    },
  )
  const user = await fetchMeWithToken(data.access)
  return { tokens: { access: data.access }, user }
}

async function fetchMeWithToken(access: string): Promise<User> {
  const { data } = await api.get<User>('/auth/me/', {
    headers: { Authorization: `Bearer ${access}` },
  })
  return data
}

/** Register a new account, then sign in automatically. */
export async function register(payload: {
  username: string
  email: string
  password: string
  first_name?: string
  last_name?: string
}): Promise<{ tokens: AccessTokenResponse; user: User }> {
  await api.post('/auth/register/', payload)
  // Backend returns the created user but no tokens — log straight in.
  return login(payload.username, payload.password)
}

/** Cookie-only refresh — no refresh token is read from JavaScript. */
export async function refreshAccessToken(): Promise<AccessTokenResponse> {
  const { data } = await api.post<AccessTokenResponse>(
    '/auth/token/cookie/refresh/',
    {},
    cookieOptions,
  )
  return data
}

/** Clear the httpOnly refresh cookie on sign-out. */
export async function logoutCookie(): Promise<void> {
  await api.post('/auth/token/cookie/logout/', {}, cookieOptions)
}

/** Drop any locally stored tokens (including legacy refresh keys). */
export function clearLocalSession() {
  tokenStorage.clear()
}
