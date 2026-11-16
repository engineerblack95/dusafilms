import { Route, Routes } from 'react-router-dom'
import PublicLayout from '@/layouts/PublicLayout'
import { Toaster } from '@/components/ui'
import Home from '@/pages/Home'
import NotFound from '@/pages/NotFound'
import {
  MoviesPage,
  GenresPage,
  WatchlistPage,
  ContinueWatchingPage,
  SearchPage,
  ProfilePage,
  SettingsPage,
  PremiumPage,
  LoginPage,
  RegisterPage,
} from '@/pages/Placeholders'

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          {/* Full pages arrive in Phase 6 / 7 */}
          <Route path="/movies" element={<MoviesPage />} />
          <Route path="/genres" element={<GenresPage />} />
          <Route path="/genres/:slug" element={<GenresPage />} />
          <Route path="/watchlist" element={<WatchlistPage />} />
          <Route path="/continue-watching" element={<ContinueWatchingPage />} />
          <Route path="/search" element={<SearchPage />} />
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
