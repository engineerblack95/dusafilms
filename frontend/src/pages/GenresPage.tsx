import { Link, useParams } from 'react-router-dom'
import { ErrorState, MovieGrid, SectionHeading, Card, CardBody } from '@/components/ui'
import { useMovies, useCategories } from '@/hooks/useMovies'
import { getApiErrorMessage } from '@/lib/apiErrors'

/** /genres — poster collage cards per genre. */
export default function GenresPage() {
  const { data: categories, isLoading, error, refetch } = useCategories()

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeading title="Browse by Genre" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {isLoading &&
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-lg bg-ink-elevated" aria-hidden />
          ))}
        {error && (
          <div className="col-span-full">
            <ErrorState
              message={getApiErrorMessage(error, 'Could not load genres.')}
              onRetry={refetch}
            />
          </div>
        )}
        {categories?.map((cat) => (
          <Link key={cat.id} to={`/genres/${cat.slug}`} aria-label={`Browse ${cat.name} movies`}>
            <Card interactive className="relative h-32 overflow-hidden">
              {cat.image_url ? (
                <img src={cat.image_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60 transition-opacity duration-200 hover:opacity-80" />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-ink-elevated to-ink-black" aria-hidden />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" aria-hidden />
              <CardBody className="absolute inset-x-0 bottom-0 flex items-center justify-between">
                <span className="text-lg font-bold text-white">{cat.name}</span>
                <span className="text-xs text-muted-white tabular-nums">{cat.movies_count}</span>
              </CardBody>
            </Card>
          </Link>
        ))}
        {categories?.length === 0 && !isLoading && !error && (
          <p className="col-span-full py-16 text-center text-muted-white">No genres yet.</p>
        )}
      </div>
    </div>
  )
}

/** /genres/:slug — all movies in one genre. */
export function GenreDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data, isLoading, error, refetch } = useMovies(slug ? { category__slug: slug } : {})

  const title = data?.results[0]?.category?.name ?? 'Genre'

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeading title={title} />
      <MovieGrid
        movies={data?.results}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        emptyMessage="No movies in this genre yet."
      />
    </div>
  )
}
