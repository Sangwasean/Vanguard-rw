import { API_BASE_URL, request } from './auth';
import type { Org, OrgType, RosterAthlete } from './orgs';
import type { RankSummary } from './api-rankings';
import type { SportKey } from './types';

/* Organization, roster and announcement endpoints. Public reads live in orgs.ts (getOrgs / getOrg). */

const V1 = `${API_BASE_URL}/api/v1`;

export type RosterStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'REMOVED';

/** ORGANIZATION: the club invited and the guardian decides. GUARDIAN: the guardian asked and the club decides. */
export type RosterInitiator = 'ORGANIZATION' | 'GUARDIAN';

export interface RosterEntry {
  id: string;
  status: RosterStatus;
  initiatedBy: RosterInitiator;
  invitedAt: string;
  respondedAt: string | null;
  organization?: { slug: string; name: string; type: OrgType; verified: boolean };
  athlete: RosterAthlete;
}

export interface Announcement { id: string; body: string; date: string }

export interface ClubFixture {
  id: string;
  title: string;
  type: string;
  sport: SportKey;
  startsAt: string;
  venue: string | null;
  district: string | null;
  /** The other club, for matches. */
  opponent: string | null;
  /** For matches: whether this club is the home side. */
  home: boolean | null;
  /** Already under way. */
  live: boolean;
}

export interface ClubResult {
  id: string;
  title: string;
  sport: SportKey;
  finalizedAt: string;
  opponent: string | null;
  score: { ours: number; theirs: number };
  outcome: 'WIN' | 'LOSS' | 'DRAW';
}

export type ClubActivityKind = 'JOINED' | 'REQUESTED' | 'INVITED' | 'DECLINED' | 'RESULT' | 'ANNOUNCEMENT';

/** One club at a glance, for its admins' dashboard. */
export interface ClubOverview {
  organization: { slug: string; name: string; type: OrgType; verified: boolean; district: string; keepsRoster: boolean };
  counts: { athletes: number; requests: number; invitations: number; followers: number; coaches: number; registrars: number; upcoming: number };
  topAthletes: { athlete: RosterAthlete; rank: RankSummary }[];
  requests: RosterEntry[];
  upcoming: ClubFixture[];
  results: ClubResult[];
  activity: { kind: ClubActivityKind; at: string; text: string; href: string | null }[];
}

export async function getOrganizationOverview(token: string, slug: string): Promise<ClubOverview> {
  const { data } = await request<{ data: ClubOverview }>(`${orgPath(slug)}/overview`, undefined, token);
  return data;
}

const orgPath = (slug: string) => `${V1}/organizations/${encodeURIComponent(slug)}`;

/** Organizations the signed-in organization admin manages. */
export async function getMyOrganizations(token: string): Promise<Org[]> {
  const { data } = await request<{ data: Org[] }>(`${V1}/me/organizations`, undefined, token);
  return data;
}

export async function getOrganizationRoster(token: string, slug: string): Promise<RosterEntry[]> {
  const { data } = await request<{ data: RosterEntry[] }>(`${orgPath(slug)}/roster`, undefined, token);
  return data;
}

/** Accepts a portfolio slug or a pasted portfolio link such as https://…/athletes/aline-uwase-ab12cd. */
export function athleteSlugFromInput(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  const match = /\/athletes\/([^/?#]+)/.exec(trimmed);
  return decodeURIComponent(match ? match[1] : trimmed);
}

export async function inviteToRoster(token: string, slug: string, athleteSlug: string): Promise<RosterEntry> {
  const { data } = await request<{ data: RosterEntry }>(`${orgPath(slug)}/roster`, { athleteSlug }, token);
  return data;
}

export async function removeFromRoster(token: string, slug: string, entryId: string): Promise<RosterEntry> {
  const { data } = await request<{ data: RosterEntry }>(`${orgPath(slug)}/roster/${entryId}`, undefined, token, 'DELETE');
  return data;
}

export async function postAnnouncement(token: string, slug: string, body: string): Promise<Announcement> {
  const { data } = await request<{ data: Announcement }>(`${orgPath(slug)}/announcements`, { body }, token);
  return data;
}

export async function deleteAnnouncement(token: string, slug: string, announcementId: string): Promise<void> {
  await request(`${orgPath(slug)}/announcements/${announcementId}`, undefined, token, 'DELETE');
}

/** Roster invitations and memberships for the signed-in guardian's athletes. */
export async function getMyRosterInvites(token: string): Promise<RosterEntry[]> {
  const { data } = await request<{ data: RosterEntry[] }>(`${V1}/me/roster-invites`, undefined, token);
  return data;
}

export async function respondToRosterInvite(token: string, entryId: string, action: 'confirm' | 'decline' | 'leave'): Promise<RosterEntry> {
  const { data } = await request<{ data: RosterEntry }>(`${V1}/roster-invites/${entryId}/${action}`, undefined, token, 'POST');
  return data;
}

/** A club admin accepts or declines a guardian's request to join. */
export async function decideJoinRequest(token: string, slug: string, entryId: string, decision: 'accept' | 'decline'): Promise<RosterEntry> {
  const { data } = await request<{ data: RosterEntry }>(`${orgPath(slug)}/roster/${entryId}/${decision}`, undefined, token, 'POST');
  return data;
}

/** A guardian asks for one of their published athletes to join an organization's roster. */
export async function requestToJoin(token: string, slug: string, athleteSlug: string): Promise<RosterEntry> {
  const { data } = await request<{ data: RosterEntry }>(`${orgPath(slug)}/join-requests`, { athleteSlug }, token);
  return data;
}

export async function getFollowedOrganizations(token: string): Promise<string[]> {
  const { data } = await request<{ data: string[] }>(`${V1}/me/followed-organizations`, undefined, token);
  return data;
}

export async function setFollowing(token: string, slug: string, follow: boolean): Promise<{ following: boolean; followers: number }> {
  const { data } = await request<{ data: { following: boolean; followers: number } }>(
    `${orgPath(slug)}/follow`, undefined, token, follow ? 'POST' : 'DELETE',
  );
  return data;
}

/** The editable organization details, in the shape the API validates. */
export interface OrgDetails {
  name: string;
  type: OrgType;
  country: string;
  sports: Org['sports'];
  province: string;
  district: string;
  sector: string;
  founded: number | null;
  description: string;
  ageGroups: string[];
  schedule: string;
  facilities: string;
  contactEmail: string;
  affiliation: string;
  licenseNumber: string;
}

export async function createOrganizationProfile(token: string, details: OrgDetails): Promise<Org> {
  const { data } = await request<{ data: Org }>(`${V1}/organizations`, { ...details }, token);
  return data;
}

export function orgDetailsFrom(org: Org): OrgDetails {
  return {
    name: org.name, type: org.type, country: org.country, sports: org.sports, province: org.province, district: org.district, sector: org.sector,
    founded: org.founded, description: org.description, ageGroups: org.ageGroups, schedule: org.schedule, facilities: org.facilities,
    affiliation: org.affiliation, licenseNumber: org.licenseNumber, contactEmail: org.contactEmail,
  };
}

export async function updateOrganization(token: string, slug: string, details: OrgDetails): Promise<Org> {
  const { data } = await request<{ data: Org }>(orgPath(slug), { ...details }, token, 'PUT');
  return data;
}
