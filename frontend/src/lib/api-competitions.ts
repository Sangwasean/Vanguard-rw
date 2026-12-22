import { API_BASE_URL, request } from './auth';
import type { SportKey } from './types';

/* Leagues, tournaments and cups, with tables worked out from finalized matches. */

const V1 = `${API_BASE_URL}/api/v1`;

export type CompetitionFormat = 'LEAGUE' | 'TOURNAMENT' | 'CUP';
export const FORMATS: { value: CompetitionFormat; label: string }[] = [
  { value: 'LEAGUE', label: 'League' },
  { value: 'TOURNAMENT', label: 'Tournament' },
  { value: 'CUP', label: 'Cup' },
];

export interface CompetitionSummary {
  slug: string;
  name: string;
  sport: SportKey;
  format: CompetitionFormat;
  formatLabel: string;
  ageGroup: string | null;
  gender: 'MALE' | 'FEMALE' | 'MIXED' | null;
  description: string | null;
  organization: { slug: string; name: string };
  currentSeason?: { id: string; name: string; teams: number } | null;
}

export interface StandingRow {
  position: number;
  organization: { slug: string; name: string };
  played: number; won: number; drawn: number; lost: number;
  for: number; against: number; difference: number; points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface CompetitionMatch {
  id: string;
  startsAt: string | null;
  home: string;
  away: string;
  status: 'UPCOMING' | 'LIVE' | 'FINAL' | 'CANCELLED';
  homeScore: number | null;
  awayScore: number | null;
  hasMatchCentre: boolean;
}

export interface CompetitionFixture {
  venue: string | null;
  id: number;
  round: number;
  home: string | null;
  away: string | null;
  homeId: number | null;
  awayId: number | null;
  homeFrom: number | null;
  awayFrom: number | null;
  eventId: string | null;
  startsAt: string | null;
  homeScore: number | null;
  awayScore: number | null;
  hasMatchCentre: boolean;
  winner: string | null;
  bye: boolean;
  tied: boolean;
}

export interface CompetitionDetail extends CompetitionSummary {
  seasons: { id: string; name: string; parentSeasonId?: number | null; division?: string | null }[];
  season: {
    id: string;
    name: string;
    startsOn: string;
    endsOn: string | null;
    pointsForWin: number;
    pointsForDraw: number;
    teams: { id: string; slug: string; name: string }[];
    standings: StandingRow[];
    matches: CompetitionMatch[];
    fixtures: CompetitionFixture[];
    awards: { label: string; name: string; slug: string }[];
    rankings: { slug: string; name: string; games: number; rating: number }[];
    awardCandidates?: { slug: string; name: string }[];
    topScorers: { stat: string | null; players: { slug: string; name: string; total: number; games: number }[] };
  } | null;
}

export async function listCompetitions(sport?: SportKey): Promise<CompetitionSummary[]> {
  const { data } = await request<{ data: CompetitionSummary[] }>(`${V1}/competitions${sport ? `?sport=${sport}` : ''}`);
  return data;
}

export async function getCompetition(slug: string, token: string | null, seasonId?: string): Promise<{ competition: CompetitionDetail; canManage: boolean }> {
  const { data, meta } = await request<{ data: CompetitionDetail; meta: { canManage: boolean } }>(
    `${V1}/competitions/${encodeURIComponent(slug)}${seasonId ? `?season=${seasonId}` : ''}`, undefined, token ?? undefined,
  );
  return { competition: data, canManage: meta.canManage };
}

export async function createCompetition(token: string, input: { name: string; sport: SportKey; format: CompetitionFormat; age_group?: string; organization: string; description?: string }): Promise<CompetitionSummary> {
  const { data } = await request<{ data: CompetitionSummary }>(`${V1}/competitions`, input, token);
  return data;
}

export async function createSeason(token: string, slug: string, input: { name: string; starts_on: string; ends_on?: string; parent_season_id?: string; division?: string }): Promise<{ id: string; name: string }> {
  const { data } = await request<{ data: { id: string; name: string } }>(`${V1}/competitions/${encodeURIComponent(slug)}/seasons`, input, token);
  return data;
}

export async function addTeam(token: string, seasonId: string, organization: string): Promise<void> {
  await request(`${V1}/competition-seasons/${seasonId}/teams`, { organization }, token);
}

export async function removeTeam(token: string, seasonId: string, organization: string): Promise<void> {
  await request(`${V1}/competition-seasons/${seasonId}/teams/${encodeURIComponent(organization)}`, undefined, token, 'DELETE');
}

export async function candidateMatches(token: string, seasonId: string): Promise<{ id: string; startsAt: string | null; home: string; away: string }[]> {
  const { data } = await request<{ data: { id: string; startsAt: string | null; home: string; away: string }[] }>(`${V1}/competition-seasons/${seasonId}/candidate-matches`, undefined, token);
  return data;
}

export async function setMatchInSeason(token: string, seasonId: string, eventId: string, counts: boolean): Promise<void> {
  await request(`${V1}/competition-seasons/${seasonId}/matches/${eventId}`, counts ? {} : undefined, token, counts ? 'PUT' : 'DELETE');
}

export async function generateSchedule(token: string, seasonId: string, timing: { first_kickoff?: string; venue?: string; round_interval_days?: number } = {}): Promise<void> {
  await request(`${V1}/competition-seasons/${seasonId}/schedule`, timing, token);
}

export async function recordTieBreaker(token: string, seasonId: string, fixture: CompetitionFixture, winner: number): Promise<void> {
  await request(`${V1}/competition-seasons/${seasonId}/schedule/${fixture.id}`, { winner_id: winner, event_id: fixture.eventId }, token, 'PATCH');
}

export async function storeAward(token: string, seasonId: string, label: string, athlete: string): Promise<void> {
  await request(`${V1}/competition-seasons/${seasonId}/awards`, { label, athlete }, token);
}

export async function competitionTeamHistory(slug: string, team: string): Promise<{ seasonId: string; season: string; standing: StandingRow }[]> {
  const { data } = await request<{ data: { seasonId: string; season: string; standing: StandingRow }[] }>(`${V1}/competitions/${encodeURIComponent(slug)}/team-history/${encodeURIComponent(team)}`);
  return data;
}
