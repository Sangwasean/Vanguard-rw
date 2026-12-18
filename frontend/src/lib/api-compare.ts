import { API_BASE_URL, request } from './auth';
import type { AthleteSummary } from './api-recruitment';
import type { SportKey } from './types';

/* Side-by-side comparison of 2 to 4 athletes in one sport, built from verified match data. */

export interface ComparisonRow {
  key: string;
  label: string;
  unit: string | null;
  values: (number | string | null)[];
  better: 'higher' | 'lower' | null;
  /** Indexes into values of the best player(s). Empty when there is no clear winner. */
  best: number[];
}

export interface RecentGame {
  eventId: string;
  playedAt: string | null;
  opponent: string;
  result: 'WIN' | 'DRAW' | 'LOSS';
  score: string;
  rating: number | null;
  minutes: number | null;
  hasMatchCentre: boolean;
}

export interface ComparedPlayer extends AthleteSummary {
  positionInSport: string | null;
  games: number | null;
  averageRating: number | null;
  recentGames: RecentGame[];
}

export interface RadarAxis {
  key: string;
  label: string;
  /** Fixed scale (10 for ratings, 100 for percentages), or null to scale to the best player. */
  max: number | null;
  values: (number | null)[];
}

export interface Comparison {
  sport: SportKey;
  source: 'GAME_BOARDS' | 'SEASON_STATS';
  explanation: string;
  players: ComparedPlayer[];
  sections: { title: string; rows: ComparisonRow[] }[];
  radar: RadarAxis[];
}

export const MAX_COMPARED = 4;

export async function compareAthletes(token: string, sport: SportKey, athleteIds: string[]): Promise<Comparison> {
  const query = new URLSearchParams({ sport, athletes: athleteIds.join(',') });
  const { data } = await request<{ data: Comparison }>(`${API_BASE_URL}/api/v1/compare?${query}`, undefined, token);
  return data;
}
