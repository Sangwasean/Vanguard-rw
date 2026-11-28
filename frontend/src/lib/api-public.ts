import { API_BASE_URL, request } from './auth';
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
  | { id: string; kind: 'ANNOUNCEMENT'; occurredAt: string; body: string; organization: { slug: string; name: string; verified: boolean } };

export function getFeed(token: string, page = 1): Promise<Paginated<FeedItem>> {
  return request(`${V1}/feed${page > 1 ? `?page=${page}` : ''}`, undefined, token);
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
