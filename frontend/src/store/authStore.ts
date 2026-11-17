import { create } from 'zustand'
import type { User } from '@/types'
import { tokenStorage } from '@/api/client'
import { fetchMe } from '@/api/auth'

/**
 * Global auth state.
 * - `hydrate()` runs once on app load: if a token pair exists, it tries
 *   /auth/me/ (the axios interceptor auto-refreshes on 401 first).
 *   On total failure the session is cleared.
 * - `hydrated` gates ProtectedRoute so we never redirect a returning
 *   user to /login before their token has been checked.
 */
interface AuthState {
  user: User | null
  isAuthenticated: boolean
  /** True once the initial token check has completed (success or failure). */
  hydrated: boolean
  hydrate: () => Promise<void>
  setUser: (user: User | null) => void
  loginWithTokens: (access: string, refresh: string, user: User) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  hydrated: false,

  hydrate: async () => {
    if (!tokenStorage.access && !tokenStorage.refresh) {
      set({ hydrated: true })
      return
    }
    try {
      const user = await fetchMe()
      set({ user, isAuthenticated: true, hydrated: true })
    } catch {
      // Interceptor already tried refreshing; refresh is dead too.
      tokenStorage.clear()
      set({ user: null, isAuthenticated: false, hydrated: true })
    }
  },

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  loginWithTokens: (access, refresh, user) => {
    tokenStorage.set(access, refresh)
    set({ user, isAuthenticated: true, hydrated: true })
  },

  logout: () => {
    tokenStorage.clear()
    set({ user: null, isAuthenticated: false, hydrated: true })
  },
}))
