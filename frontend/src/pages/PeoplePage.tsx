import { Link } from 'react-router-dom'
import { Users } from 'lucide-react'
import { Avatar, ErrorState, SectionHeading } from '@/components/ui'
import { usePeople } from '@/hooks/usePeople'
import { getApiErrorMessage } from '@/lib/apiErrors'

/** /people — public index of cast and crew with published credits. */
export default function PeoplePage() {
  const { data, isLoading, error, refetch } = usePeople()
  const people = data?.results ?? []

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeading
        title="Cast & Crew"
        action={<Users className="h-5 w-5 text-brand-red" aria-hidden />}
      />

      {isLoading && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" aria-hidden>
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-lg bg-ink-surface" />
          ))}
        </div>
      )}

      {error && (
        <ErrorState
          message={getApiErrorMessage(error, 'Could not load cast and crew.')}
          onRetry={refetch}
        />
      )}

      {!isLoading && !error && people.length === 0 && (
        <p className="py-16 text-center text-muted-white">
          No cast or crew profiles yet.
        </p>
      )}

      {!isLoading && !error && people.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {people.map((person) => (
            <li key={person.id}>
              <Link
                to={`/people/${person.slug}`}
                className="flex h-full flex-col items-center gap-3 rounded-lg border border-ink-border bg-ink-surface p-4 text-center transition hover:border-brand-red/50 hover:bg-ink-elevated"
              >
                <Avatar src={person.photo_url} name={person.name} size="lg" />
                <span className="text-sm font-semibold text-pure-white">{person.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
