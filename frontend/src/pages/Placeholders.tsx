/**
 * Phase 6 builds the real pages; these placeholders keep the
 * sidebar nav functional so no route 404s in the meantime.
 */
export function ComingSoon({ page, note }: { page: string; note?: string }) {
  return (
    <div className="animate-fade-in flex min-h-[50vh] flex-col items-center justify-center gap-2 text-center">
      <p className="text-2xl font-bold">
        <span className="text-brand-red">{page}</span> page
      </p>
      <p className="text-muted-white">{note ?? 'Built in Phase 6 against the Django API.'}</p>
    </div>
  )
}

export const MoviesPage = () => <ComingSoon page="Movies" />
export const GenresPage = () => <ComingSoon page="Genres" />
export const WatchlistPage = () => <ComingSoon page="Watchlist" note="Requires sign-in (Phase 7)." />
export const ContinueWatchingPage = () => <ComingSoon page="Continue Watching" note="Requires sign-in (Phase 7)." />
export const SearchPage = () => <ComingSoon page="Search" />
export const ProfilePage = () => <ComingSoon page="Profile" note="Requires sign-in (Phase 7)." />
export const SettingsPage = () => <ComingSoon page="Settings" />
export const PremiumPage = () => <ComingSoon page="Premium" note="Planned subscription feature." />
export const LoginPage = () => <ComingSoon page="Sign In" note="JWT auth wired in Phase 7." />
export const RegisterPage = () => <ComingSoon page="Register" note="JWT auth wired in Phase 7." />
