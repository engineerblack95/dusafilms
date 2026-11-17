import { Route, Routes } from 'react-router-dom'
import PublicLayout from '@/layouts/PublicLayout'
import { Toaster } from '@/components/ui'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import Home from '@/pages/Home'
import MovieDetailPage from '@/pages/MovieDetailPage'
import WatchPage from '@/pages/WatchPage'
import SearchPage from '@/pages/SearchPage'
import GenresPage, { GenreDetailPage } from '@/pages/GenresPage'
import WatchlistPage from '@/pages/WatchlistPage'
import NotFound from '@/pages/NotFound'
import {
  ProfilePage,
  SettingsPage,
  PremiumPage,
  LoginPage,
  RegisterPage,
  ContinueWatchingPage,
  MoviesPage,
} from '@/pages/Placeholders'

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/movies/:slug" element={<MovieDetailPage />} />
          <Route path="/watch/:slug" element={<WatchPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/genres" element={<GenresPage />} />
          <Route path="/genres/:slug" element={<GenreDetailPage />} />
          <Route
            path="/watchlist"
            element={
              <ProtectedRoute>
                <WatchlistPage />
              </ProtectedRoute>
            }
          />
          {/* Phase 7 replaces these placeholders with real pages */}
          <Route path="/movies" element={<MoviesPage />} />
          <Route path="/continue-watching" element={<ContinueWatchingPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/premium" element={<PremiumPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  )
}
