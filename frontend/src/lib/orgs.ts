import type { EventItem, SportKey } from './types';
import { API_BASE_URL } from './auth';

export type OrgType = 'ACADEMY' | 'CLUB' | 'FEDERATION' | 'SCHOOL';

export const ORG_TYPE_LABEL: Record<OrgType, string> = {
  ACADEMY: 'Academy', CLUB: 'Club', FEDERATION: 'Federation or association', SCHOOL: 'School',
};

export interface Org {
  slug: string;
  name: string;
  type: OrgType;
  country: string;
  sports: SportKey[];
  province: string;
  district: string;
  sector: string;
  verified: boolean;
  founded: number | null;
  description: string;
  ageGroups: string[];
  schedule: string;
  facilities: string;
  contactEmail: string;
  affiliation: string;
  licenseNumber: string;
  followers: number;
  announcements: { id: string; body: string; date: string }[];
  /** Set for organizations loaded from the API. */
  id?: string;
  /** Number of guardian-confirmed athletes (API organizations). */
  rosterCount?: number;
  /** Guardian-confirmed athletes, on the API detail response only. */
  roster?: RosterAthlete[];
  /** The club's coaches, on the API detail response only. */
  coaches?: { id: string; name: string; avatarUrl: string | null; title: string | null }[];
}

/** An athlete card on a public roster. Minors carry only the initial of their last name. */
export interface RosterAthlete {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  age: number;
  verified: boolean;
  sports: SportKey[];
  /** Best national rank, on the admin roster list for confirmed athletes only. */
  bestRank?: import('./api-rankings').RankSummary | null;
}

export const orgSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const orgsApi = (baseUrl: string) => `${baseUrl.replace(/\/+$/, '')}/api/v1/organizations`;
const ORGS_REVALIDATE_SECONDS = 60;

/**
 * Public organization reads from the API. There is no sample fallback: when the API cannot be reached the
 * directory is empty and a detail page reports the failure.
 */
async function fetchOrgs<T>(url: string): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      next: { revalidate: ORGS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true, data: ((await response.json()) as { data: T }).data };
  } catch {
    return { ok: false, status: 0 };
  }
}

export async function getOrgs(baseUrl = API_BASE_URL): Promise<Org[]> {
  const result = await fetchOrgs<Org[]>(orgsApi(baseUrl));
  return result.ok ? result.data : [];
}

export async function getOrg(slug: string, baseUrl = API_BASE_URL): Promise<Org | undefined> {
  const result = await fetchOrgs<Org>(`${orgsApi(baseUrl)}/${encodeURIComponent(slug)}`);
  if (result.ok) return result.data;
  if (result.status === 404) return undefined;
  throw new Error('Could not load this organisation. Try again shortly.');
}

/** Guardian-confirmed athletes, as returned by the organization detail endpoint. */
export const orgRoster = (org: Org): RosterAthlete[] => org.roster ?? [];

export const orgRosterCount = (org: Org) => org.rosterCount ?? orgRoster(org).length;
/** Events hosted as this organization (events link to their host organization by slug). */
export const orgEvents = (org: Org, events: (EventItem & { organization?: { slug: string } | null })[]) =>
  events.filter((e) => e.organization?.slug === org.slug);
