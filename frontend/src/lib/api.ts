import { API_BASE_URL, request } from './auth';
import type { Filters } from './discover';
import type { AthleteDraftPayload } from './wizard';
import type { AthleteProfile, Paginated } from './types';

/** Athlete API calls. All of them need the signed-in user's token; the API decides what each role may see. */

/* ---------- Live athlete API (requires a signed-in account) ---------- */

const V1 = `${API_BASE_URL}/api/v1`;

/** Converts the scout filter form into discovery query parameters the API accepts. */
export function discoverQuery(filters: Filters, page = 1): string {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.sport) params.set('sport', filters.sport);
  filters.positions.forEach((position) => params.append('positions[]', position));
  if (filters.province) params.set('province', filters.province);
  if (filters.district) params.set('district', filters.district);
  if (filters.sector) params.set('sector', filters.sector);
  if (filters.ageMin !== '') params.set('age_min', String(filters.ageMin));
  if (filters.ageMax !== '') params.set('age_max', String(filters.ageMax));
  if (filters.verifiedOnly) params.set('verified', '1');
  if (filters.sort === 'rating' && filters.sport) params.set('sort', 'rating');
  if (page > 1) params.set('page', String(page));
  return params.toString();
}

export function discoverAthletes(token: string, filters: Filters, page = 1): Promise<Paginated<AthleteProfile>> {
  const query = discoverQuery(filters, page);
  return request(`${V1}/discover/athletes${query ? `?${query}` : ''}`, undefined, token);
}

export async function getAthleteProfile(token: string, slug: string): Promise<AthleteProfile> {
  const { data } = await request<{ data: AthleteProfile }>(`${V1}/athletes/${encodeURIComponent(slug)}`, undefined, token);
  return data;
}

export async function getMyAthleteProfiles(token: string): Promise<AthleteProfile[]> {
  const { data } = await request<{ data: AthleteProfile[] }>(`${V1}/me/athletes`, undefined, token);
  return data;
}

/** Publishes the wizard payload as a new profile. The API clears the private draft. */
export async function publishAthleteProfile(token: string, payload: AthleteDraftPayload): Promise<AthleteProfile> {
  const { data } = await request<{ data: AthleteProfile }>(`${V1}/athletes`, { ...payload }, token);
  return data;
}

/** Saves an owner's changes to a published profile. Sport details and milestones are kept as the registrar recorded them. */
export async function updateAthleteProfile(token: string, slug: string, payload: AthleteDraftPayload): Promise<AthleteProfile> {
  const { data } = await request<{ data: AthleteProfile }>(`${V1}/athletes/${encodeURIComponent(slug)}`, { ...payload }, token, 'PUT');
  return data;
}
