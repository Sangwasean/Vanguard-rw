import { API_BASE_URL, request } from './auth';
import type { AthleteSummary } from './api-recruitment';
import type { SportKey } from './types';

/* Talent spotlight: athletes featured from verified match data, with guardian approval for minors. */

const V1 = `${API_BASE_URL}/api/v1`;

/** Values match App\Enums\SpotlightCategory. */
export const SPOTLIGHT_CATEGORIES = [
  { value: 'PLAYER_OF_THE_WEEK', label: 'Player of the week' },
  { value: 'PLAYER_OF_THE_MONTH', label: 'Player of the month' },
  { value: 'TEAM_OF_THE_WEEK', label: 'Team of the week' },
  { value: 'IN_FORM', label: 'Players in form' },
  { value: 'RISING_STAR', label: 'Rising stars' },
  { value: 'MOST_IMPROVED', label: 'Most improved' },
  { value: 'TOP_GOAL_SCORER', label: 'Top goal scorers' },
  { value: 'BEST_GOALKEEPER', label: 'Best goalkeepers' },
  { value: 'TOP_BASKETBALL_PERFORMER', label: 'Top basketball performers' },
  { value: 'HIDDEN_GEM', label: 'Hidden gems' },
] as const;

export type SpotlightCategory = (typeof SPOTLIGHT_CATEGORIES)[number]['value'];
export type SpotlightStatus = 'AWAITING_GUARDIAN' | 'PUBLISHED' | 'DECLINED' | 'WITHDRAWN';

export const STATUS_LABEL: Record<SpotlightStatus, string> = {
  AWAITING_GUARDIAN: 'Waiting for the family',
  PUBLISHED: 'Live',
  DECLINED: 'Declined by the family',
  WITHDRAWN: 'Taken down',
};

/** Friendly names for the numbers stored with a spotlight. */
export const STAT_LABEL: Record<string, string> = {
  games: 'Matches', averageRating: 'Avg rating', goals: 'Goals', saves: 'Saves', cleanSheets: 'Clean sheets',
  previousRating: 'Rating before', improvement: 'Improvement',
  pointsPerGame: 'Points / game', reboundsPerGame: 'Rebounds / game', assistsPerGame: 'Assists / game',
  wins: 'Wins', draws: 'Draws', difference: 'Score difference',
};

export interface Spotlight {
  id: string;
  category: SpotlightCategory;
  categoryLabel: string;
  sport: SportKey;
  periodStart: string;
  periodEnd: string;
  headline: string;
  reason: string;
  stats: Record<string, number>;
  status: SpotlightStatus;
  publishedAt: string | null;
  athlete: { slug: string; name: string; district: string; position: string | null } | null;
  team: { slug: string; name: string; district: string | null } | null;
}

export interface SpotlightSuggestion {
  athlete?: AthleteSummary;
  team?: { id: string; slug: string; name: string; district: string | null };
  headline: string;
  reason: string;
  stats: Record<string, number>;
  alreadyFeatured: boolean;
}

export async function getPublicSpotlights(filters: { category?: SpotlightCategory; sport?: SportKey } = {}): Promise<Spotlight[]> {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value) as [string, string][]);
  const { data } = await request<{ data: Spotlight[] }>(`${V1}/spotlights${query.size ? `?${query}` : ''}`);
  return data;
}

export async function getMySpotlights(token: string): Promise<Spotlight[]> {
  const { data } = await request<{ data: Spotlight[] }>(`${V1}/me/spotlights`, undefined, token);
  return data;
}

export async function decideSpotlight(token: string, id: string, action: 'approve' | 'decline' | 'withdraw'): Promise<Spotlight> {
  const { data } = await request<{ data: Spotlight }>(`${V1}/spotlights/${encodeURIComponent(id)}/${action}`, {}, token);
  return data;
}

export async function listAdminSpotlights(token: string): Promise<Spotlight[]> {
  const { data } = await request<{ data: Spotlight[] }>(`${V1}/admin/spotlights`, undefined, token);
  return data;
}

export async function getSuggestions(token: string, category: SpotlightCategory, sport: SportKey): Promise<{ periodStart: string; periodEnd: string; suggestions: SpotlightSuggestion[] }> {
  const { data } = await request<{ data: { periodStart: string; periodEnd: string; suggestions: SpotlightSuggestion[] } }>(
    `${V1}/admin/spotlights/suggestions?${new URLSearchParams({ category, sport })}`, undefined, token,
  );
  return data;
}

export async function createSpotlight(token: string, input: { category: SpotlightCategory; sport: SportKey; athlete_profile_id?: string; organization_id?: string; headline?: string; reason?: string }): Promise<Spotlight> {
  const { data } = await request<{ data: Spotlight }>(`${V1}/admin/spotlights`, input, token);
  return data;
}

export async function withdrawSpotlightAsAdmin(token: string, id: string): Promise<Spotlight> {
  const { data } = await request<{ data: Spotlight }>(`${V1}/admin/spotlights/${encodeURIComponent(id)}/withdraw`, {}, token);
  return data;
}
