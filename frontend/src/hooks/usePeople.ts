import { useQuery } from '@tanstack/react-query'
import { fetchPeople, fetchPerson } from '@/api/people'

const PEOPLE_STALE = 5 * 60_000

/** Phase 8: public people index and profile queries. */
export function usePeople() {
  return useQuery({
    queryKey: ['people'],
    queryFn: fetchPeople,
    staleTime: PEOPLE_STALE,
  })
}

export function usePerson(slug: string | undefined) {
  return useQuery({
    queryKey: ['person', slug],
    queryFn: () => fetchPerson(slug as string),
    enabled: !!slug,
    staleTime: PEOPLE_STALE,
  })
}
