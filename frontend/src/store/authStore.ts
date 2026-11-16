import { create } from 'zustand'
import type { User } from '@/types'
import { tokenStorage } from '@/api/client'

/**
 * Global auth state. Phase 7 wires login()/logout() to the API;
 * hydration from the persisted token happens there too.
 */
interface AuthState {
  user: User | null
  isAuthenticated: boolean
  setUser: (user: User | null) => void
  loginWithTokens: (access: string, refresh: string, user: User) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  loginWithTokens: (access, refresh, user) => {
    tokenStorage.set(access, refresh)
    set({ user, isAuthenticated: true })
  },
  logout: () => {
    tokenStorage.clear()
    set({ user: null, isAuthenticated: false })
  },
}))
