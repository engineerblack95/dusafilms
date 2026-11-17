import { Navigate, useLocation } from 'react-router-dom'
import { Clapperboard } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

/**
 * Wraps routes that require sign-in. Waits for the initial token
 * check (`hydrated`) so returning users with a valid session aren't
 * bounced to /login on a hard refresh. Unauthenticated users are
 * redirected to /login, with the current path returned after login.
 */
export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const hydrated = useAuthStore((s) => s.hydrated)
  const location = useLocation()

  if (!hydrated) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Clapperboard className="h-8 w-8 animate-pulse text-brand-red" aria-hidden />
        <p className="text-sm text-hint-white">Checking your session…</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  return <>{children}</>
}
