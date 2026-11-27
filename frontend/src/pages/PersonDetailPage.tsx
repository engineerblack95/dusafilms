import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clapperboard } from 'lucide-react'
import { Avatar, Button, SectionHeading } from '@/components/ui'
import { usePerson } from '@/hooks/usePeople'

/** /people/:slug — biography and published movie credits. */
export default function PersonDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data: person, isLoading, isError } = usePerson(slug)

  if (isLoading) {
    return (
      <div className="animate-fade-in space-y-6">
        <div className="h-40 animate-pulse rounded-lg bg-ink-surface" aria-hidden />
        <div className="h-6 w-1/3 animate-pulse rounded bg-ink-surface" aria-hidden />
      </div>
    )
  }

  if (isError || !person) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <p className="text-2xl font-bold">Person not found</p>
        <Link to="/people">
          <Button variant="secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Cast &amp; Crew
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="animate-fade-in space-y-10 pb-8">
      <section className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <Avatar
          src={person.photo_url}
          name={person.name}
          size="lg"
          className="h-24 w-24 text-3xl"
        />
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">{person.name}</h1>
          {person.bio && (
            <p className="max-w-2xl whitespace-pre-line text-sm leading-relaxed text-muted-white">
              {person.bio}
            </p>
          )}
        </div>
      </section>

      <section aria-label="Filmography" className="space-y-4">
        <SectionHeading
          title="Filmography"
          action={<Clapperboard className="h-5 w-5 text-brand-red" aria-hidden />}
        />
        {person.credits.length === 0 ? (
          <p className="py-10 text-center text-muted-white">No published credits yet.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {person.credits.map((credit) => (
              <li key={`${credit.movie_id}-${credit.order}`}>
                <Link
                  to={`/movies/${credit.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-lg border border-ink-border bg-ink-surface transition hover:border-brand-red/50"
                >
                  <div className="aspect-[2/3] w-full bg-ink-elevated">
                    {credit.thumbnail_url && (
                      <img
                        src={credit.thumbnail_url}
                        alt=""
                        className="h-full w-full object-cover transition group-hover:opacity-80"
                      />
                    )}
                  </div>
                  <div className="space-y-1 p-3">
                    <p className="line-clamp-2 text-sm font-semibold text-pure-white">
                      {credit.title}
                    </p>
                    <p className="text-xs text-hint-white">{credit.role}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
