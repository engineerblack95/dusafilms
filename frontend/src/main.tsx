import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { useAuthStore } from './store/authStore'
import './styles/globals.css'
import './styles/scrollbar.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, // cache API data for 1 min
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

/**
 * Hydrate the auth session once before first paint of routes:
 * if a token pair exists in localStorage, validate it against /auth/me/
 * (auto-refresh happens in the axios interceptor).
 */
useAuthStore.getState().hydrate()

function Root() {
  // Safety net: if the module-level call was skipped (e.g. HMR edge cases)
  const hydrate = useAuthStore((s) => s.hydrate)
  const hydrated = useAuthStore((s) => s.hydrated)
  useEffect(() => {
    if (!hydrated) void hydrate()
  }, [hydrated, hydrate])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
