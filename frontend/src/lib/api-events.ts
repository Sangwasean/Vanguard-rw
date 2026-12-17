import { API_BASE_URL, request } from './auth';
import type { Attendee } from './checkin';
import type { toEventPayload } from './event-form';
import type { EventItem, SportKey } from './types';

/**
 * Live events API: public listing and detail, organiser tools, guardian passes and gate check-in.
 */

const V1 = `${API_BASE_URL}/api/v1`;

export interface ApiEvent extends EventItem {
  visibility: 'PUBLIC' | 'INVITE_ONLY';
  gender: 'MALE' | 'FEMALE' | null;
  registrationDeadline: string | null;
  cancelled: boolean;
  acceptingRegistrations: boolean;
  isOrganizer: boolean;
  canViewHostRegistrations?: boolean;
  /** The academy or club hosting the event, when it is hosted as one. */
  organization: { slug: string; name: string } | null;
  startedAt: string | null;
  assignedRegistrars?: { id: string; name: string }[];
  lineups?: { organizationSlug: string; organizationName: string; athleteId: string; athleteName: string; jerseyNumber: number }[];
  /** The event organiser who created it, when they hold the organiser role. */
  organizer?: { id: string; name: string } | null;
}

/** Sports registrars can score live on a game board. Matches in other sports are scheduled but not scored. */
export const GAME_BOARD_SPORTS: SportKey[] = ['SOCCER', 'BASKETBALL', 'VOLLEYBALL', 'HANDBALL', 'NETBALL'];

export type GameBoardStatus = 'RUNNING' | 'PAUSED' | 'FINAL';

export interface GameStatRule { key: string; label: string; short: string; derived?: boolean }

/** How the sport is played on the board. Sent by the API, so the board never hard-codes a sport. */
export interface GameBoardRules {
  periods: number;
  /** This match's half or quarter length. Null for volleyball, which is played to points in sets rather than against a clock. */
  periodSeconds: number | null;
  /** The sport's standard length, for comparison (game boards only). */
  standardPeriodSeconds?: number | null;
  periodLabel: string;
  periodShort: string;
  scoring: 'POINTS' | 'SETS';
  /** Points needed to win the set in play (volleyball only). */
  setTarget: number | null;
  setsToWin: number | null;
  stats: GameStatRule[];
  /** `pointTo: 'opponent'` marks a fault (a volleyball error): the player is charged with it, the other team gets the points. */
  actions: { key: string; label: string; points: number; pointTo: 'own' | 'opponent'; team: boolean }[];
}

export interface GameBoardPlayer {
  active: boolean;
  starter: boolean;
  athleteId: string;
  name: string;
  /** Set when the athlete has a published portfolio. */
  profileSlug: string | null;
  jerseyNumber: number;
  organizationSlug: string;
  organizationName: string;
  side: 'home' | 'away';
  played: boolean;
  ratingParts: Record<string, number>;
  stats: Record<string, number | null>;
}

export interface GameBoardPlay {
  id: string;
  action: string;
  label: string;
  points: number;
  /** Who the points went to: 'opponent' when the player's fault gave the other team the point. */
  pointTo: 'own' | 'opponent';
  /** The side that scored (the opponent of the player's team for a fault). */
  side: 'home' | 'away' | null;
  period: number;
  secondsRemaining: number | null;
  athleteId: string | null;
  athleteName: string | null;
  jerseyNumber: number | null;
  organizationName: string | null;
  /** Only sent to the match's registrars. */
  registrarName: string | null;
  createdAt: string | null;
}

export interface GameBoard {
  lineupEditable: boolean;
  starterLimit: number;
  lineupVersion: number;
  substitutions: { out: string; in: string; period: number; seconds: number }[];
  eventId: string;
  sport: SportKey;
  rules: GameBoardRules;
  home: { slug: string; name: string };
  away: { slug: string; name: string };
  period: number;
  /** True until the first period's clock has run, while the period length can still be changed. */
  periodLengthEditable: boolean;
  secondsRemaining: number | null;
  status: GameBoardStatus;
  clockStartedAt: string | null;
  homeScore: number;
  awayScore: number;
  periodScores: { home: number; away: number }[];
  finalizedAt: string | null;
  lineups: GameBoardPlayer[];
  actions: GameBoardPlay[];
}

export interface AthleteGame {
  eventId: string;
  title: string;
  sport: SportKey;
  playedAt: string | null;
  venue: string | null;
  team: string;
  opponent: string;
  teamScore: number;
  opponentScore: number;
  result: 'WIN' | 'LOSS' | 'DRAW';
  athlete: { id: string; name: string; jerseyNumber: number };
  scoring: GameBoardRules['scoring'];
  /** Public matches have a match centre page with the full box score. */
  hasMatchCentre: boolean;
  statColumns: Omit<GameStatRule, 'derived'>[];
  played: boolean;
  ratingParts: Record<string, number>;
  stats: Record<string, number | null>;
}

export interface RegistrarGame {
  id: string;
  title: string;
  sport: SportKey;
  playedAt: string | null;
  venue: string | null;
  home: { name: string; score: number };
  away: { name: string; score: number };
}

export async function getRegistrarGames(token: string): Promise<RegistrarGame[]> {
  const { data } = await request<{ data: RegistrarGame[] }>(`${V1}/registrar/games`, undefined, token);
  return data;
}

export async function getMyGames(token: string): Promise<AthleteGame[]> {
  const { data } = await request<{ data: AthleteGame[] }>(`${V1}/me/games`, undefined, token);
  return data;
}

export interface EventPass {
  id: string;
  eventId: string;
  eventTitle: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  district: string;
  eventCancelled: boolean;
  athleteSlug: string;
  athleteName: string;
  token: string;
  code: string;
  checkedInAt: string | null;
}

export interface EventInvitation {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  athleteName: string;
}

export async function getEventInvitations(token: string, eventId: string): Promise<EventInvitation[]> {
  const { data } = await request<{ data: EventInvitation[] }>(`${V1}/events/${eventId}/invitations`, undefined, token);
  return data;
}

export async function inviteAthleteToEvent(token: string, eventId: string, athleteSlug: string): Promise<void> {
  await request(`${V1}/events/${eventId}/invitations`, { athleteSlug }, token);
}

export function respondToEventInvitation(token: string, eventId: string, invitationId: string, decision: 'accept' | 'decline') {
  return request<{ data: EventInvitation; pass: EventPass | null }>(`${V1}/events/${eventId}/invitations/${invitationId}/response`, { decision }, token);
}

export interface ApiAttendee extends Attendee {
  checkedInAt: string | null;
  checkInMethod: 'scan' | 'manual' | null;
}

export interface EventScoutAthlete {
  slug: string;
  name: string;
  age: number;
  gender: 'MALE' | 'FEMALE';
  district: string;
  verified: boolean;
  sports: { sport: SportKey; position: string | null; yearsPlaying: number | null; isPrimary: boolean }[];
}

export interface SyncResult {
  registrationId: string;
  status: 'checked_in' | 'already_checked_in' | 'not_found';
  checkedInAt?: string;
}

export type EventPayload = ReturnType<typeof toEventPayload>;

export interface MatchSetup {
  organizations: { slug: string; name: string; athletes: { id: string; firstName: string; lastName: string; sports: SportKey[] }[]; registrars: { id: string; name: string }[] }[];
  registrars: { id: string; name: string }[];
}

/** Rosters and registrars for a match form. Pass the event id when editing, so assigned registrars can load its saved participants. */
export async function getMatchSetup(token: string, organizationSlugs: [string, string], sport: SportKey, eventId?: string): Promise<MatchSetup> {
  const params = new URLSearchParams({ 'organizations[0]': organizationSlugs[0], 'organizations[1]': organizationSlugs[1], sport });
  if (eventId) params.set('event', eventId);
  const { data } = await request<{ data: MatchSetup }>(`${V1}/registrar/match-setup?${params}`, undefined, token);
  return data;
}

export async function startMatch(token: string, eventId: string): Promise<ApiEvent> {
  const { data } = await request<{ data: ApiEvent }>(`${V1}/events/${encodeURIComponent(eventId)}/start`, undefined, token, 'POST');
  return data;
}

const gameBoardUrl = (eventId: string) => `${V1}/events/${encodeURIComponent(eventId)}/game-board`;

/** The registrars' live score sheet. Only the match's registrars can open it. */
export async function changeLineup(token: string, eventId: string, version: number, change: { starters: string[] } | { out: string; in: string }) {
  const { data } = await request<{ data: GameBoard }>(gameBoardUrl(eventId) + '/lineup', { ...change, version }, token, 'PATCH');
  return data;
}

export async function getGameBoard(token: string, eventId: string): Promise<GameBoard> {
  const { data } = await request<{ data: GameBoard }>(gameBoardUrl(eventId), undefined, token);
  return data;
}

/** Records one play. Team plays (a volleyball point nobody is credited with) leave out the athlete. */
export async function recordGameAction(token: string, eventId: string, play: { action: string; organizationSlug: string; athleteId?: string }): Promise<GameBoard> {
  const { data } = await request<{ data: GameBoard }>(`${gameBoardUrl(eventId)}/actions`, play, token, 'POST');
  return data;
}

/** Removes one recorded play and reverses its score and stat change. Not allowed once the match is final. */
export async function undoGameAction(token: string, eventId: string, actionId: string): Promise<GameBoard> {
  const { data } = await request<{ data: GameBoard }>(`${gameBoardUrl(eventId)}/actions/${encodeURIComponent(actionId)}`, undefined, token, 'DELETE');
  return data;
}

/** Starts or pauses the clock, moves to the next period or set, or ends the match (FINAL). */
/**
 * Moves the clock or the period on. `expectedPeriod` and `expectedStatus` are what this screen last showed: the API
 * refuses the change (409) when another registrar's device has moved the board on since.
 */
export async function updateGameClock(token: string, eventId: string, update: {
  period: number; secondsRemaining: number | null; status: GameBoardStatus; expectedPeriod: number; expectedStatus: Exclude<GameBoardStatus, 'FINAL'>;
}): Promise<GameBoard> {
  const { data } = await request<{ data: GameBoard }>(`${gameBoardUrl(eventId)}/clock`, update, token, 'PATCH');
  return data;
}

/** Sets how many minutes each half or quarter lasts in this match. Only allowed before the first one starts. */
export async function setGamePeriodLength(token: string, eventId: string, minutes: number): Promise<GameBoard> {
  const { data } = await request<{ data: GameBoard }>(`${gameBoardUrl(eventId)}/period-length`, { minutes }, token, 'PATCH');
  return data;
}

/** Event ids are numeric; anything else cannot be an event. */
export const isLiveEventId = (id: string) => /^\d+$/.test(id);

/** Page metadata for an event route, or a "Page not found" title when the id cannot be an event (the page shows the 404). */
export function eventPageMetadata(metadata: import('next').Metadata) {
  return async ({ params }: { params: Promise<{ id: string }> }): Promise<import('next').Metadata> =>
    isLiveEventId((await params).id) ? metadata : { title: 'Page not found', robots: { index: false } };
}

export async function getLiveEvents(): Promise<ApiEvent[]> {
  const { data } = await request<{ data: ApiEvent[] }>(`${V1}/events`);
  return data;
}

/**
 * Upcoming public events for server-rendered pages, cached for a minute.
 * Returns an empty list when the API cannot be reached, so the page still renders.
 */
export async function fetchPublicEvents(filter: { organization?: string } = {}, baseUrl = API_BASE_URL): Promise<ApiEvent[]> {
  const query = filter.organization ? `?organization=${encodeURIComponent(filter.organization)}` : '';
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/v1/events${query}`, { headers: { Accept: 'application/json' }, next: { revalidate: 60 } });
    if (!response.ok) return [];
    const { data } = (await response.json()) as { data: ApiEvent[] };
    return data;
  } catch {
    return [];
  }
}

/** Sends the token when there is one, so organisers can open their own unpublished events. */
export async function getLiveEvent(id: string, token?: string | null): Promise<ApiEvent> {
  const { data, canViewHostRegistrations } = await request<{ data: ApiEvent; canViewHostRegistrations: boolean }>(`${V1}/events/${encodeURIComponent(id)}`, undefined, token ?? undefined);
  return { ...data, canViewHostRegistrations };
}

export async function getMyEvents(token: string, organizationSlug?: string): Promise<ApiEvent[]> {
  const query = organizationSlug ? `?organization=${encodeURIComponent(organizationSlug)}` : '';
  const { data } = await request<{ data: ApiEvent[] }>(`${V1}/me/events${query}`, undefined, token);
  return data;
}

export async function createEvent(token: string, payload: EventPayload): Promise<ApiEvent> {
  const { data } = await request<{ data: ApiEvent }>(`${V1}/events`, { ...payload }, token);
  return data;
}

export async function updateEvent(token: string, id: string, payload: EventPayload): Promise<ApiEvent> {
  const { data } = await request<{ data: ApiEvent }>(`${V1}/events/${encodeURIComponent(id)}`, { ...payload }, token, 'PUT');
  return data;
}

export async function cancelEvent(token: string, id: string): Promise<ApiEvent> {
  const { data } = await request<{ data: ApiEvent }>(`${V1}/events/${id}/cancel`, undefined, token, 'POST');
  return data;
}

export async function registerForEvent(token: string, eventId: string, athleteSlug?: string): Promise<EventPass> {
  const { data } = await request<{ data: EventPass }>(`${V1}/events/${eventId}/registrations`, athleteSlug ? { athleteSlug } : {}, token);
  return data;
}

export async function getMyPasses(token: string): Promise<EventPass[]> {
  const { data } = await request<{ data: EventPass[] }>(`${V1}/me/passes`, undefined, token);
  return data;
}

export async function cancelPass(token: string, passId: string): Promise<void> {
  await request(`${V1}/me/passes/${passId}`, undefined, token, 'DELETE');
}

export async function getEventAttendees(token: string, eventId: string): Promise<ApiAttendee[]> {
  const { data } = await request<{ data: ApiAttendee[] }>(`${V1}/events/${eventId}/attendees`, undefined, token);
  return data;
}

export async function getRegisteredEventAthletes(token: string, eventId: string): Promise<EventScoutAthlete[]> {
  const { data } = await request<{ data: EventScoutAthlete[] }>(`${V1}/events/${eventId}/athletes`, undefined, token);
  return data;
}

/** Looks a pass up on the server and checks it in. Used when the gate list on the phone does not know the code. */
export async function checkInPass(
  token: string,
  eventId: string,
  scan: { token: string } | { code: string },
): Promise<{ data: ApiAttendee; alreadyCheckedIn: boolean }> {
  return request(`${V1}/events/${eventId}/check-ins`, { ...scan }, token);
}

export async function syncCheckIns(
  token: string,
  eventId: string,
  checkIns: { registrationId: string; at: string; method: 'scan' | 'manual' }[],
): Promise<SyncResult[]> {
  const { data } = await request<{ data: SyncResult[] }>(
    `${V1}/events/${eventId}/check-ins/sync`,
    { checkIns: checkIns.map((c) => ({ ...c, registrationId: Number(c.registrationId) })) },
    token,
  );
  return data;
}

export async function undoCheckIn(token: string, eventId: string, registrationId: string): Promise<void> {
  await request(`${V1}/events/${eventId}/check-ins/${registrationId}`, undefined, token, 'DELETE');
}

/* ---------- Offline copies on this phone ---------- */

/** Reads a cached value, or null when storage is unavailable or empty. */
export function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeCache(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage full or blocked: the live copy still works */ }
}

export const passesCacheKey = (userId: string | number) => `vanguard:passes:${userId}`;
export const attendeesCacheKey = (eventId: string) => `vanguard:attendees:${eventId}`;
