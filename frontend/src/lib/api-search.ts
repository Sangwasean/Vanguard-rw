import { API_BASE_URL, request } from './auth';

/* Top-bar search for people and clubs. */

export type SearchHitKind = 'coach' | 'scout' | 'organizer' | 'club';

/** One search result. For clubs, `id` is the club's slug. */
export interface SearchHit {
  kind: SearchHitKind;
  id: string;
  name: string;
  /** People only: their profile photo, when they have one. */
  avatarUrl?: string | null;
  subtitle: string;
  verified?: boolean;
}

export interface PeopleSearchResults {
  people: SearchHit[];
  clubs: SearchHit[];
}

export async function searchPeople(token: string, query: string): Promise<PeopleSearchResults> {
  const { data } = await request<{ data: PeopleSearchResults }>(
    `${API_BASE_URL}/api/v1/search/people?q=${encodeURIComponent(query)}`, undefined, token,
  );
  return data;
}

/** Where each kind of result opens. */
export function searchHitHref(hit: SearchHit): string {
  switch (hit.kind) {
    case 'coach': return `/coaches/${hit.id}`;
    case 'scout': return `/scouts/${hit.id}`;
    case 'organizer': return `/organizers/${hit.id}`;
    case 'club': return `/orgs/${hit.id}`;
  }
}
