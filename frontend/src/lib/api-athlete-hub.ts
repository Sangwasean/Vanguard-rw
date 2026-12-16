import { API_BASE_URL, request } from './auth';
import type { RankSummary } from './api-rankings';
import type { SportKey } from './types';

export interface HubClub {
  slug: string;
  name: string;
  type: string;
  district: string | null;
  province: string | null;
  verified: boolean;
  sports: SportKey[];
  status: 'CONFIRMED' | 'PENDING';
  /** Who has to act on a pending membership: the club (the family asked) or the family (the club invited). */
  awaiting: 'CLUB' | 'FAMILY' | null;
  since: string | null;
  /** Members only. */
  schedule: string | null;
  facilities: string | null;
  contactEmail: string | null;
}

export interface HubEvent {
  id: string;
  title: string;
  type: 'TRYOUT' | 'TRAINING_CAMP' | 'TOURNAMENT' | 'WORKSHOP' | 'MATCH';
  sport: SportKey;
  startsAt: string;
  endsAt: string;
  venue: string;
  district: string;
  host: string;
  opponent: string | null;
  live: boolean;
  /** Named in the match lineup. */
  inLineup: boolean;
  /** Has an event pass. */
  registered: boolean;
  hasMatchCentre: boolean;
}

export interface HubNews {
  id: string;
  body: string;
  postedAt: string;
  club: { slug: string; name: string };
}

export interface HubGame {
  eventId: string;
  title: string;
  sport: SportKey;
  playedAt: string | null;
  team: string | null;
  opponent: string | null;
  teamScore: number;
  opponentScore: number;
  result: 'WIN' | 'LOSS' | 'DRAW';
  scoring: 'POINTS' | 'SETS';
  hasMatchCentre: boolean;
  stats: { label: string; short: string; value: number }[];
}

export interface HubRanking {
  sport: SportKey;
  season: string;
  /** Team sports rank from finished match game boards; the others from statistics a registrar enters. */
  fromGameBoards: boolean;
  sampleLabel: string;
  played: number;
  needed: number;
  ratingLabel: string;
  rank: RankSummary | null;
}

export interface AthleteHub {
  athlete: {
    slug: string;
    firstName: string;
    lastName: string;
    age: number;
    ageGroup: string;
    gender: 'MALE' | 'FEMALE';
    published: boolean;
    sports: SportKey[];
  };
  clubs: HubClub[];
  upcoming: HubEvent[];
  news: HubNews[];
  games: HubGame[];
  rankings: HubRanking[];
}

/** One of the family's athletes: clubs, what is coming up, club news, recent games and ranking progress. */
export async function getAthleteHub(token: string, slug: string): Promise<AthleteHub> {
  const { data } = await request<{ data: AthleteHub }>(`${API_BASE_URL}/api/v1/athletes/${encodeURIComponent(slug)}/hub`, undefined, token);
  return data;
}
