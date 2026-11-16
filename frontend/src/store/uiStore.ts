import { create } from 'zustand'

/**
 * UI state: sidebar collapsed flag persisted to localStorage,
 * mobile drawer visibility.
 */
interface UiState {
  collapsed: boolean
  mobileOpen: boolean
  toggleCollapsed: () => void
  setMobileOpen: (open: boolean) => void
}

const COLLAPSE_KEY = 'dusa_sidebar_collapsed'

const initialCollapsed = (() => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === 'true'
  } catch {
    return false
  }
})()

export const useUiStore = create<UiState>((set, get) => ({
  collapsed: initialCollapsed,
  mobileOpen: false,
  toggleCollapsed: () => {
    const next = !get().collapsed
    try {
      localStorage.setItem(COLLAPSE_KEY, String(next))
    } catch {
      /* storage unavailable — state still works in-memory */
    }
    set({ collapsed: next })
  },
  setMobileOpen: (open) => set({ mobileOpen: open }),
}))
