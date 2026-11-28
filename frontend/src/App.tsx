import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import PublicLayout from '@/layouts/PublicLayout'
import { Toaster } from '@/components/ui'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import Home from '@/pages/Home'
import MovieDetailPage from '@/pages/MovieDetailPage'
import PeoplePage from '@/pages/PeoplePage'
import PersonDetailPage from '@/pages/PersonDetailPage'
import SearchPage from '@/pages/SearchPage'
import GenresPage, { GenreDetailPage } from '@/pages/GenresPage'
import WatchlistPage from '@/pages/WatchlistPage'
import ContinueWatchingPage from '@/pages/ContinueWatchingPage'
import ProfilePage from '@/pages/ProfilePage'
import LoginPage from '@/pages/LoginPage'
import RegisterPage from '@/pages/RegisterPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage'
import NotFound from '@/pages/NotFound'
import MoviesPage from '@/pages/MoviesPage'
import SettingsPage from '@/pages/SettingsPage'
import NotificationsPage from '@/pages/NotificationsPage'
import PremiumPage from '@/pages/PremiumPage'
import AboutPage from '@/pages/AboutPage'

// hls.js is heavy; keep it out of the initial bundle until /watch is opened.
const WatchPage = lazy(() => import('@/pages/WatchPage'))

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/movies/:slug" element={<MovieDetailPage />} />
          <Route
            path="/watch/:slug"
            element={
              <Suspense
                fallback={
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black text-muted-white">
                    Loading player…
                  </div>
                }
              >
                <WatchPage />
              </Suspense>
            }
          />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/genres" element={<GenresPage />} />
          <Route path="/genres/:slug" element={<GenreDetailPage />} />
          {/* Auth-gated */}
          <Route
            path="/watchlist"
            element={
              <ProtectedRoute>
                <WatchlistPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/continue-watching"
            element={
              <ProtectedRoute>
                <ContinueWatchingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/people/:slug" element={<PersonDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/movies" element={<MoviesPage />} />
          <Route path="/premium" element={<PremiumPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  )
}
