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
  gender: 'MALE' | 'FEMALE';
  rating: number;
}

export interface StatLine {
  id: string;
  sport: SportKey;
  season: string;
  /** MANUAL lines are entered by registrars; GAME lines are rebuilt from finalized match boards. */
  source: 'MANUAL' | 'GAME';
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

/** A table that exists for the current filters: athletes are only ever compared within one age group and category. */
export interface RankingGroupSummary {
  ageGroup: AgeGroup;
  gender: 'MALE' | 'FEMALE';
  total: number;
}

/** One page of one ranked table, plus every available table (for tabs) and the clubs in this table. */
export interface RankingTable {
  data: RankingRow[];
  groups: RankingGroupSummary[];
  clubs: { slug: string; name: string }[];
  meta: {
    sport: SportKey;
    season: string;
    ageGroup: AgeGroup | null;
    gender: 'MALE' | 'FEMALE' | null;
    district: string | null;
    scope: 'national' | 'district';
    /** Athletes ranked in the selected table. */
    groupTotal: number;
    /** Rows left after search, club and verified filters. */
    total: number;
    page: number;
    perPage: number;
    lastPage: number;
    ratingLabel: string;
    higherIsBetter: boolean;
    explanation: string;
  };
}

export interface RankingFilters {
  sport: SportKey;
  season?: string;
  district?: string;
  ageGroup?: AgeGroup | '';
  gender?: 'MALE' | 'FEMALE' | '';
  q?: string;
  club?: string;
  verified?: boolean;
  page?: number;
  perPage?: number;
}

let metricsCache: Promise<StatMetricsReference> | null = null;

/** Metric definitions and rating explanations. Public reference data, fetched once per page load. */
export function getStatMetrics(): Promise<StatMetricsReference> {
  metricsCache ??= request<{ data: StatMetricsReference }>(`${V1}/stat-metrics`).then(({ data }) => data);
  metricsCache.catch(() => { metricsCache = null; });
  return metricsCache;
}

export function getRankings(token: string, filters: RankingFilters): Promise<RankingTable> {
  const params = new URLSearchParams({ sport: filters.sport });
  if (filters.season) params.set('season', filters.season);
  if (filters.district) params.set('district', filters.district);
  if (filters.ageGroup) params.set('age_group', filters.ageGroup);
  if (filters.gender) params.set('gender', filters.gender);
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.club) params.set('club', filters.club);
  if (filters.verified) params.set('verified', '1');
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  if (filters.perPage) params.set('per_page', String(filters.perPage));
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
  return definition && !definition.higherIsBetter ? `${value.toFixed(2)} s` : value.toFixed(2);
}

/** "U16 Girls", "U21 Men": youth age groups say girls and boys, U21 and older say women and men. */
export function categoryLabel(ageGroup: AgeGroup, gender: 'MALE' | 'FEMALE'): string {
  const adult = ageGroup === 'U21' || ageGroup === '21+';
  const word = gender === 'FEMALE' ? (adult ? 'Women' : 'Girls') : (adult ? 'Men' : 'Boys');
  return `${ageGroup} ${word}`;
}
