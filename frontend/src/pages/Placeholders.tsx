/**
 * Remaining placeholders keep the sidebar nav functional so no route
 * 404s. Login/Register/Profile/Continue Watching are real since Phase 7.
 */
export function ComingSoon({ page, note }: { page: string; note?: string }) {
  return (
    <div className="animate-fade-in flex min-h-[50vh] flex-col items-center justify-center gap-2 text-center">
      <p className="text-2xl font-bold">
        <span className="text-brand-red">{page}</span> page
      </p>
      <p className="text-muted-white">{note ?? 'Coming soon.'}</p>
    </div>
  )
}

export const MoviesPage = () => <ComingSoon page="Movies" note="A full catalog grid is planned." />
export const SettingsPage = () => <ComingSoon page="Settings" note="Account settings are planned." />
export const PremiumPage = () => <ComingSoon page="Premium" note="Planned subscription feature." />
