import { API_BASE_URL, request } from './auth';
import type { GameBoard } from './api-events';
import type { Paginated, SportKey } from './types';

/**
 * The platform-wide matches section: fixtures, live scores and final results with box scores.
 */

const V1 = `${API_BASE_URL}/api/v1`;

export type MatchStatus = 'UPCOMING' | 'LIVE' | 'FINAL' | 'CANCELLED';
export type MatchTab = 'upcoming' | 'live' | 'results';

export interface MatchHighlight {
  name: string;
  side: 'home' | 'away';
  value: number;
  label: string;
}

export interface MatchSummary {
  id: string;
  title: string;
  sport: SportKey;
  status: MatchStatus;
  startsAt: string;
  endsAt: string;
  startedAt: string | null;
  finalizedAt: string | null;
  venue: string;
  district: string;
  home: { slug: string | null; name: string };
  away: { slug: string | null; name: string };
  hasGameBoard: boolean;
  homeScore: number | null;
  awayScore: number | null;
  period: number | null;
  periods: number | null;
  periodLabel: string | null;
  scoring: 'POINTS' | 'SETS' | null;
  periodScores: { home: number; away: number }[];
  /** The top performers of a finished match, by the sport's headline statistic. */
  highlights: MatchHighlight[];
}

export interface MatchDetail extends MatchSummary {
  playClips?: Record<string, { id: string; title: string; embedUrl: string }[]>;
  description: string | null;
  board: GameBoard | null;
}

export interface MatchFilters {
  status: MatchTab;
  sport?: SportKey | '';
  q?: string;
  page?: number;
}

export type MatchPage = Paginated<MatchSummary> & { counts: { live: number } };

export function getMatches(token: string, filters: MatchFilters): Promise<MatchPage> {
  const params = new URLSearchParams({ status: filters.status });
  if (filters.sport) params.set('sport', filters.sport);
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  return request(`${V1}/matches?${params}`, undefined, token);
}

export async function getMatch(token: string, id: string): Promise<MatchDetail> {
  const { data } = await request<{ data: MatchDetail }>(`${V1}/matches/${encodeURIComponent(id)}`, undefined, token);
  return data;
}

/** Which side won, or null for a draw or a match without a result. */
export function matchWinner(match: Pick<MatchSummary, 'status' | 'homeScore' | 'awayScore'>): 'home' | 'away' | null {
  if (match.status !== 'FINAL' || match.homeScore === null || match.awayScore === null || match.homeScore === match.awayScore) return null;
  return match.homeScore > match.awayScore ? 'home' : 'away';
}
