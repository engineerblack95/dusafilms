import { useState } from 'react'
import { Search as SearchIcon } from 'lucide-react'
import { Input, Select, MovieGrid, SectionHeading } from '@/components/ui'
import { useMovies, useCategories } from '@/hooks/useMovies'
import { useDebounce } from '@/hooks/useDebounce'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [ordering, setOrdering] = useState('-upload_time')
  const debounced = useDebounce(query, 400)

  const { data, isLoading } = useMovies({
    ...(debounced ? { search: debounced } : {}),
    ...(category ? { category__slug: category } : {}),
    ...(ordering ? { ordering } : {}),
  })
  const { data: categories } = useCategories()

  return (
    <div className="animate-fade-in space-y-6">
      <SectionHeading title="Search" />

      {/* Search + filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-hint-white"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies by title or description…"
            aria-label="Search movies"
            className="pl-11"
            autoFocus
          />
        </div>
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by genre"
          className="sm:w-48"
        >
          <option value="">All genres</option>
          {categories?.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </Select>
        <Select
          value={ordering}
          onChange={(e) => setOrdering(e.target.value)}
          aria-label="Sort results"
          className="sm:w-48"
        >
          <option value="-upload_time">Newest first</option>
          <option value="upload_time">Oldest first</option>
          <option value="title">Title A–Z</option>
          <option value="-comments_count">Most discussed</option>
        </Select>
      </div>

      {debounced || category ? (
        <p className="text-sm text-hint-white tabular-nums">
          {isLoading ? 'Searching…' : `${data?.count ?? 0} result(s)`}
        </p>
      ) : null}

      <MovieGrid
        movies={data?.results}
        isLoading={isLoading}
        emptyMessage={debounced || category ? 'No movies match your search.' : 'Type to search the catalog.'}
      />
    </div>
  )
}
