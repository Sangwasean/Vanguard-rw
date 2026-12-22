import { API_BASE_URL, request } from './auth';
import type { AthleteSummary } from './api-recruitment';
import { emptyFilters, type Filters } from './discover';
import type { SportKey } from './types';

/* Saved talent searches with daily alerts, and rules-based recommendations. */

const V1 = `${API_BASE_URL}/api/v1/me`;

/** The filters as the API stores them (the same names Discover uses). */
export interface SearchFilters {
  q?: string;
  sport?: SportKey;
  positions?: string[];
  province?: string;
  district?: string;
  sector?: string;
  age_min?: number;
  age_max?: number;
  verified?: boolean;
}

export interface SavedSearch {
  id: string;
  name: string;
  filters: SearchFilters;
  alerts: boolean;
  matches: number;
  createdAt: string;
}

export interface Recommendation {
  athlete: AthleteSummary;
  score: number;
  reasons: string[];
}

export function toSearchFilters(filters: Filters): SearchFilters {
  return {
    ...(filters.query.trim() ? { q: filters.query.trim() } : {}),
    ...(filters.sport ? { sport: filters.sport } : {}),
    ...(filters.positions.length ? { positions: filters.positions } : {}),
    ...(filters.province ? { province: filters.province } : {}),
    ...(filters.district ? { district: filters.district } : {}),
    ...(filters.sector ? { sector: filters.sector } : {}),
    ...(filters.ageMin !== '' ? { age_min: filters.ageMin } : {}),
    ...(filters.ageMax !== '' ? { age_max: filters.ageMax } : {}),
    ...(filters.verifiedOnly ? { verified: true } : {}),
  };
}

export function fromSearchFilters(saved: SearchFilters): Filters {
  return {
    ...emptyFilters,
    query: saved.q ?? '',
    sport: saved.sport ?? '',
    positions: saved.positions ?? [],
    province: saved.province ?? '',
    district: saved.district ?? '',
    sector: saved.sector ?? '',
    ageMin: saved.age_min ?? '',
    ageMax: saved.age_max ?? '',
    verifiedOnly: !!saved.verified,
  };
}

export async function listSavedSearches(token: string): Promise<SavedSearch[]> {
  const { data } = await request<{ data: SavedSearch[] }>(`${V1}/saved-searches`, undefined, token);
  return data;
}

export async function saveSearch(token: string, input: { name: string; filters: SearchFilters; alerts: boolean }): Promise<SavedSearch> {
  const { data } = await request<{ data: SavedSearch }>(`${V1}/saved-searches`, { ...input, filters: { ...input.filters } }, token);
  return data;
}

export async function updateSavedSearch(token: string, id: string, changes: { alerts?: boolean; name?: string }): Promise<SavedSearch> {
  const { data } = await request<{ data: SavedSearch }>(`${V1}/saved-searches/${encodeURIComponent(id)}`, changes, token, 'PATCH');
  return data;
}

export async function deleteSavedSearch(token: string, id: string): Promise<void> {
  await request(`${V1}/saved-searches/${encodeURIComponent(id)}`, undefined, token, 'DELETE');
}

export async function getRecommendations(token: string, query = ''): Promise<Recommendation[]> {
  const { data } = await request<{ data: Recommendation[] }>(`${V1}/recommendations${query ? '?' + query : ''}`, undefined, token);
  return data;
}
