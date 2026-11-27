import { create } from 'zustand'
import type { User } from '@/types'
import { tokenStorage } from '@/api/client'
import { fetchMe, logoutCookie, refreshAccessToken } from '@/api/auth'

/**
 * Global auth state.
 * - `hydrate()` runs once on app load: if an access token exists it is checked
 *   with /auth/me/; a 401 triggers the axios interceptor's cookie refresh.
 *   If no access token exists, try the httpOnly cookie first.
 * - `hydrated` gates ProtectedRoute so we never redirect a returning
 *   user to /login before their session has been checked.
 */
interface AuthState {
  user: User | null
  isAuthenticated: boolean
  /** True once the initial session check has completed (success or failure). */
  hydrated: boolean
  hydrate: () => Promise<void>
  setUser: (user: User | null) => void
  loginWithToken: (access: string, user: User) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  hydrated: false,

  hydrate: async () => {
    try {
      if (!tokenStorage.access) {
        const { access } = await refreshAccessToken()
        tokenStorage.set(access)
      }
      const user = await fetchMe()
      set({ user, isAuthenticated: true, hydrated: true })
    } catch {
      tokenStorage.clear()
      set({ user: null, isAuthenticated: false, hydrated: true })
    }
  },

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  loginWithToken: (access, user) => {
    tokenStorage.set(access)
    set({ user, isAuthenticated: true, hydrated: true })
  },

  logout: () => {
    void logoutCookie().catch(() => {})
    tokenStorage.clear()
    set({ user: null, isAuthenticated: false, hydrated: true })
  },
}))
