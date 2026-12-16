import { API_BASE_URL, request } from './auth';
import type { MatchSummary } from './api-matches';
import type { Org } from './orgs';
import type { EventItem, EventType, Paginated, SportKey } from './types';

/**
 * Public pages: homepage stats and listings, the signed-in feed and the contact form.
 * Server reads return null when the API cannot be reached, so pages show empty states instead of sample data.
 */

const V1 = `${API_BASE_URL}/api/v1`;
const PUBLIC_REVALIDATE_SECONDS = 60;

export interface PublicStats {
  athletes: number;
  verifiedAthletes: number;
  organizations: number;
  upcomingEvents: number;
  districts: number;
}

async function readPublic<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${V1}${path}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: PUBLIC_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    return ((await response.json()) as { data: T }).data;
  } catch {
    return null;
  }
}

export const getPublicStats = () => readPublic<PublicStats>('/stats');

/** Published, public events that have not ended, soonest first. */
export const getPublicEvents = () => readPublic<EventItem[]>('/events');

/** Real organisations only. Unlike `getOrgs`, this never falls back to sample organisations. */
export const getPublicOrganizations = () => readPublic<Org[]>('/organizations');

/* ---------- Feed (signed-in) ---------- */

export interface FeedEvent {
  id: string;
  type: EventType;
  sport: SportKey;
  title: string;
  host: string;
  startsAt: string;
  venue: string;
  district: string;
  feeRwf: number;
  minAge: number;
  maxAge: number;
}

export type FeedItem =
  | { id: string; kind: 'EVENT'; occurredAt: string; event: FeedEvent }
  | MilestonePost
  | MatchResultPost
  | { id: string; kind: 'ANNOUNCEMENT'; occurredAt: string; body: string; organization: { slug: string; name: string; verified: boolean } };

/** A finished public match, posted when its registrars end the game board. */
export interface MatchResultPost { id: string; kind: 'MATCH_RESULT'; occurredAt: string; match: MatchSummary }

export function getFeed(token: string, page = 1): Promise<Paginated<FeedItem>> {
  return request(`${V1}/feed${page > 1 ? `?page=${page}` : ''}`, undefined, token);
}

export interface MilestoneMention {
  id: string;
  kind: 'person' | 'organization';
  name: string;
}

export interface MilestonePost {
  id: string;
  kind: 'MILESTONE';
  occurredAt: string;
  milestone: {
    id: string;
    title: string;
    sport: SportKey;
    achievedOn: string;
    athleteName: string;
    body: string | null;
    likes: number;
    comments: number;
    liked: boolean;
    attachments: { links: string[]; coverUrl: string | null; videoUrl: string | null };
    mentions: { name: string; href: string | null }[];
  };
}

export function findMilestoneMentions(token: string, query: string) {
  return request<{ data: MilestoneMention[] }>(`${V1}/milestone-mentions?q=${encodeURIComponent(query)}`, undefined, token);
}

export function publishMilestone(token: string, slug: string, payload: FormData) {
  return request<{ data: MilestonePost }>(`${V1}/athletes/${encodeURIComponent(slug)}/milestones`, payload, token);
}

export interface MilestoneComment {
  id: string;
  author: string;
  authorAvatarUrl: string | null;
  body: string;
  createdAt: string;
}

export function likeMilestone(token: string, id: string, liked: boolean) {
  return request<{ data: { liked: boolean; likes: number } }>(`${V1}/feed/milestones/${id}/like`, { liked }, token, 'PUT');
}

export function getMilestoneComments(token: string, id: string, before?: string) {
  const query = before ? `?before=${encodeURIComponent(before)}` : '';
  return request<{ data: MilestoneComment[]; next: string | null }>(`${V1}/feed/milestones/${id}/comments${query}`, undefined, token);
}

export function addMilestoneComment(token: string, id: string, body: string) {
  return request<{ data: MilestoneComment }>(`${V1}/feed/milestones/${id}/comments`, { body }, token);
}

export function getMilestonePost(token: string, id: string) {
  return request<{ data: MilestonePost }>(`${V1}/feed/milestones/${encodeURIComponent(id)}`, undefined, token);
}

/* ---------- Contact form ---------- */

export type ContactTopic = 'support' | 'club' | 'event' | 'safeguarding' | 'general';

export interface ContactPayload {
  topic: ContactTopic;
  name: string;
  email: string;
  phone?: string;
  organization?: string;
  message: string;
}

/** Sends the message to the support inbox and returns its reference, e.g. "VG-7KQ2M9". */
export async function submitContactMessage(payload: ContactPayload, token?: string | null): Promise<string> {
  const { data } = await request<{ data: { reference: string } }>(`${V1}/contact`, { ...payload }, token ?? undefined);
  return data.reference;
}
