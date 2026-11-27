import { api } from './client'
import type { Paginated, PersonDetail, PersonSummary } from '@/types'

/** Phase 8: public person index/profile fetchers. */

export async function fetchPeople(): Promise<Paginated<PersonSummary>> {
  const { data } = await api.get('/people/')
  return data
}

export async function fetchPerson(slug: string): Promise<PersonDetail> {
  const { data } = await api.get(`/people/${slug}/`)
  return data
}
