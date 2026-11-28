import { createRoot } from 'react-dom/client'

import AppRoot from './AppRoot'
import { useAuthStore } from './store/authStore'
import './styles/globals.css'
import './styles/scrollbar.css'

/**
 * Hydrate the auth session once before first paint of routes:
 * if a token pair exists in localStorage, validate it against /auth/me/
 * (auto-refresh happens in the axios interceptor).
 */
useAuthStore.getState().hydrate()

createRoot(document.getElementById('root')!).render(<AppRoot />)
