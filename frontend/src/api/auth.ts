import { api, tokenStorage } from './client'
import type {
  PasswordChangePayload,
  PasswordResetConfirmPayload,
  PasswordResetRequestPayload,
  User,
  UserSettingsPayload,
} from '@/types'

/**
 * Auth endpoints (JWT, SimpleJWT on the backend):
 *   POST /auth/token/      { username, password } -> { access, refresh }
 *   POST /auth/register/   { username, email, password, ... } -> user
 *   GET  /auth/me/         -> current user (requires access token)
 */

export interface TokenResponse {
  access: string
  refresh: string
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

/** Exchange credentials for tokens, then hydrate the user object. */
export async function login(username: string, password: string): Promise<{ tokens: TokenResponse; user: User }> {
  const { data: tokens } = await api.post<TokenResponse>('/auth/token/', { username, password })
  // /me/ is unauthenticated via plain axios? No — use `api` so the
  // just-obtained access token is attached by the request interceptor.
  const user = await fetchMeWithToken(tokens.access)
  return { tokens, user }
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
}): Promise<{ tokens: TokenResponse; user: User }> {
  await api.post('/auth/register/', payload)
  // Backend returns the created user but no tokens — log straight in.
  return login(payload.username, payload.password)
}

/** Refresh-only axios call (no retry interceptor) — used by the store's hydrate. */
export async function refreshAccessToken(refresh: string): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>('/auth/token/refresh/', { refresh })
  return data
}

/** Sign out everywhere this device can reach: just drop local tokens. */
export function clearLocalSession() {
  tokenStorage.clear()
}
