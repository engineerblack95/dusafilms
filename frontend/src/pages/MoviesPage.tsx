import { useMemo, useState } from 'react'
import { RotateCcw, Search as SearchIcon } from 'lucide-react'
import {
  Button, Input, MovieGrid, SectionHeading, Select,
} from '@/components/ui'
import { useCategories, useMovieCatalog } from '@/hooks/useMovies'
import { useDebounce } from '@/hooks/useDebounce'
import type { Movie } from '@/types'

const CURRENT_YEAR = new Date().getFullYear()

const SORT_OPTIONS = [
  { value: '-upload_time', label: 'Newest first' },
  { value: 'upload_time', label: 'Oldest first' },
  { value: '-view_count', label: 'Most watched' },
  { value: '-release_year', label: 'Newest release' },
  { value: 'release_year', label: 'Oldest release' },
  { value: 'title', label: 'Title A–Z' },
  { value: '-title', label: 'Title Z–A' },
  { value: '-comments_count', label: 'Most discussed' },
] as const

/** /movies — full catalog grid with exact filters and incremental paging. */
export default function MoviesPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [genre, setGenre] = useState('')
  const [year, setYear] = useState('')
  const [language, setLanguage] = useState('')
  const [maturity, setMaturity] = useState('')
  const [sort, setSort] = useState<string>('-upload_time')

  const debouncedQuery = useDebounce(query, 400)
  const { data: categories } = useCategories()

  const params = useMemo(() => ({
    ...(debouncedQuery ? { search: debouncedQuery } : {}),
    ...(category ? { category__slug: category } : {}),
    ...(genre ? { genres__slug: genre } : {}),
    ...(year ? { release_year: Number(year) } : {}),
    ...(language ? { language } : {}),
    ...(maturity ? { maturity_rating: maturity } : {}),
    ordering: sort,
  }), [debouncedQuery, category, genre, year, language, maturity, sort])

  const catalog = useMovieCatalog(params)
  const movies = useMemo<Movie[]>(
    () => catalog.data?.pages.flatMap((page) => page.results) ?? [],
    [catalog.data],
  )
  const total = catalog.data?.pages[0]?.count ?? 0

  const years = useMemo(() => {
    const values = new Set<number>(
      Array.from({ length: 31 }, (_, index) => CURRENT_YEAR - index),
    )
    movies.forEach((movie) => {
      if (movie.release_year) values.add(movie.release_year)
    })
    return Array.from(values).sort((a, b) => b - a)
  }, [movies])

  const languages = useMemo(() => {
    const values = new Set<string>()
    movies.forEach((movie) => {
      if (movie.language) values.add(movie.language)
    })
    if (language) values.add(language)
    return Array.from(values).sort()
  }, [movies, language])

  const maturityOptions = useMemo(() => {
    const values = new Set<string>()
    movies.forEach((movie) => {
      if (movie.maturity_rating) values.add(movie.maturity_rating)
    })
    if (maturity) values.add(maturity)
    return Array.from(values).sort()
  }, [movies, maturity])

  const hasFilters = Boolean(
    debouncedQuery || category || genre || year || language || maturity
    || sort !== '-upload_time',
  )

  const clearFilters = () => {
    setQuery('')
    setCategory('')
    setGenre('')
    setYear('')
    setLanguage('')
    setMaturity('')
    setSort('-upload_time')
  }

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeading
        title="All movies"
        action={
          <span className="text-sm text-hint-white tabular-nums">
            {catalog.isFetching && !catalog.data ? 'Loading…' : `${total} title(s)`}
          </span>
        }
      />

      <div className="space-y-3 rounded-lg border border-ink-border bg-ink-surface p-4">
        <div className="relative">
          <label className="sr-only" htmlFor="catalog-search">Search the catalog</label>
          <SearchIcon
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-hint-white"
            aria-hidden
          />
          <Input
            id="catalog-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title or description…"
            className="pl-11"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="sr-only" htmlFor="catalog-category">Category</label>
            <Select
              id="catalog-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {categories?.map((item) => (
                <option key={item.id} value={item.slug}>{item.name}</option>
              ))}
            </Select>
          </div>

          <div>
            <label className="sr-only" htmlFor="catalog-genre">Genre</label>
            <Select
              id="catalog-genre"
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
              aria-label="Filter by genre"
            >
              <option value="">All genres</option>
              {categories?.map((item) => (
                <option key={item.id} value={item.slug}>{item.name}</option>
              ))}
            </Select>
          </div>

          <div>
            <label className="sr-only" htmlFor="catalog-year">Release year</label>
            <Select
              id="catalog-year"
              value={year}
              onChange={(event) => setYear(event.target.value)}
              aria-label="Filter by release year"
            >
              <option value="">All years</option>
              {years.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </Select>
          </div>

          <div>
            <label className="sr-only" htmlFor="catalog-sort">Sort order</label>
            <Select
              id="catalog-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Sort movies"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </div>

          <div>
            <label className="sr-only" htmlFor="catalog-language">Language</label>
            <Select
              id="catalog-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              aria-label="Filter by language"
              disabled={languages.length === 0}
            >
              <option value="">All languages</option>
              {languages.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </Select>
          </div>

          <div>
            <label className="sr-only" htmlFor="catalog-maturity">Maturity rating</label>
            <Select
              id="catalog-maturity"
              value={maturity}
              onChange={(event) => setMaturity(event.target.value)}
              aria-label="Filter by maturity rating"
              disabled={maturityOptions.length === 0}
            >
              <option value="">All ratings</option>
              {maturityOptions.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </Select>
          </div>
        </div>

        {hasFilters && (
          <Button size="sm" variant="ghost" onClick={clearFilters}>
            <RotateCcw className="h-4 w-4" aria-hidden /> Clear filters
          </Button>
        )}
      </div>

      {catalog.isError ? (
        <div className="space-y-3 py-12 text-center">
          <p className="text-muted-white">Could not load the catalog.</p>
          <Button variant="secondary" onClick={() => catalog.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <MovieGrid
            movies={movies}
            isLoading={catalog.isPending && !catalog.data}
            emptyMessage={hasFilters ? 'No movies match these filters.' : 'No movies yet.'}
          />

          {catalog.hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                onClick={() => catalog.fetchNextPage()}
                disabled={catalog.isFetchingNextPage}
              >
                {catalog.isFetchingNextPage ? 'Loading…' : 'Load more'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
