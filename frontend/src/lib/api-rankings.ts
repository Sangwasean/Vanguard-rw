import { API_BASE_URL, request } from './auth';
import type { AthleteProfile, SportKey } from './types';

const V1 = `${API_BASE_URL}/api/v1`;

export const AGE_GROUPS = ['U12', 'U14', 'U16', 'U18', 'U21', '21+'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export interface MetricDefinition {
  key: string;
  label: string;
  unit: string | null;
  min: number;
  max: number;
  integer: boolean;
  optional: boolean;
}

export interface SportStatDefinition {
  metrics: MetricDefinition[];
  ratingLabel: string;
  higherIsBetter: boolean;
  sampleKey: string;
  minSample: number;
  explanation: string;
}

export interface StatMetricsReference {
  sports: Record<SportKey, SportStatDefinition>;
  ageGroups: AgeGroup[];
  currentSeason: string;
}

/** An athlete's national rank within their sport, season, age group and gender. */
export interface RankSummary {
  rank: number;
  total: number;
  sport: SportKey;
  season: string;
  ageGroup: AgeGroup;
  rating: number;
}

export interface StatLine {
  id: string;
  sport: SportKey;
  season: string;
  metrics: Record<string, number>;
  rating: number | null;
  ratingLabel: string;
  qualified: boolean;
  minSample: number;
  organization: { slug: string; name: string } | null;
  recordedAt: string;
  rank: RankSummary | null;
}

export interface RankingRow {
  rank: number;
  rating: number;
  season: string;
  ageGroup: AgeGroup;
  metrics: Record<string, number>;
  organization: { slug: string; name: string } | null;
  athlete: AthleteProfile;
}

export interface RankingTable {
  data: RankingRow[];
  meta: {
    sport: SportKey;
    season: string;
    ageGroup: AgeGroup | null;
    total: number;
    ratingLabel: string;
    higherIsBetter: boolean;
    explanation: string;
  };
}

export interface RankingFilters {
  sport: SportKey;
  ageGroup?: AgeGroup | '';
  gender?: 'MALE' | 'FEMALE' | '';
  district?: string;
  season?: string;
}

let metricsCache: Promise<StatMetricsReference> | null = null;

/** Metric definitions and rating explanations. Public reference data, fetched once per page load. */
export function getStatMetrics(): Promise<StatMetricsReference> {
  metricsCache ??= request<{ data: StatMetricsReference }>(`${V1}/stat-metrics`).then(({ data }) => data);
  metricsCache.catch(() => { metricsCache = null; });
  return metricsCache;
}

export function getRankings(token: string, filters: RankingFilters): Promise<RankingTable> {
  const params = new URLSearchParams({ sport: filters.sport, limit: '100' });
  if (filters.ageGroup) params.set('age_group', filters.ageGroup);
  if (filters.gender) params.set('gender', filters.gender);
  if (filters.district) params.set('district', filters.district);
  if (filters.season) params.set('season', filters.season);
  return request(`${V1}/rankings?${params.toString()}`, undefined, token);
}

export async function getAthleteStats(token: string, slug: string): Promise<StatLine[]> {
  const { data } = await request<{ data: StatLine[] }>(`${V1}/athletes/${encodeURIComponent(slug)}/stats`, undefined, token);
  return data;
}

export async function saveAthleteStats(
  token: string,
  slug: string,
  payload: { sport: SportKey; season: string; metrics: Record<string, number | null> },
): Promise<StatLine> {
  const { data } = await request<{ data: StatLine }>(`${V1}/athletes/${encodeURIComponent(slug)}/stats`, { ...payload }, token, 'PUT');
  return data;
}

export async function deleteStatLine(token: string, slug: string, lineId: string): Promise<void> {
  await request(`${V1}/athletes/${encodeURIComponent(slug)}/stats/${encodeURIComponent(lineId)}`, undefined, token, 'DELETE');
}

/** A rating for display: seconds for swimming, otherwise trimmed to two decimals. */
export function formatRating(value: number, definition?: Pick<SportStatDefinition, 'higherIsBetter'>): string {
  return definition && !definition.higherIsBetter ? `${value.toFixed(2)} s` : value.toFixed(2).replace(/\.?0+$/, '');
}
