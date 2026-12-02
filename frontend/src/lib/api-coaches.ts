import { API_BASE_URL, request } from './auth';
import type { ScoutRole } from './api-scouts';
import type { OrgType } from './orgs';
import type { AthleteProfile, SportKey } from './types';

/* Coaches, coach notes and public scout profiles. */

const V1 = `${API_BASE_URL}/api/v1`;
const orgPath = (slug: string) => `${V1}/organizations/${encodeURIComponent(slug)}`;

/** A coach as their club's admins see them. */
export interface Coach {
  id: string;
  name: string;
  email: string;
  title: string | null;
  appointedAt: string | null;
}

/** One club a coach belongs to, with its athletes. */
export interface CoachSquad {
  organization: { slug: string; name: string; type: OrgType; district: string; sports: SportKey[] };
  title: string | null;
  athletes: (AthleteProfile & { coachNoteCount: number })[];
}

export interface CoachNote {
  id: string;
  body: string;
  author: { id: string; name: string } | null;
  organization: { slug: string; name: string };
  mine: boolean;
  createdAt: string;
}

export type CoachType = 'HEAD_COACH' | 'ASSISTANT_COACH' | 'PERSONAL_COACH' | 'STRENGTH_CONDITIONING_COACH' | 'YOUTH_DEVELOPMENT_COACH' | 'GOALKEEPER_COACH' | 'TACTICAL_VIDEO_ANALYST' | 'DRYLAND';
export interface CoachTypeSelection { sport: SportKey; types: CoachType[] }

export const COACH_TYPE_OPTIONS: Record<SportKey, { value: CoachType; label: string }[]> = {
  SOCCER: [
    { value: 'HEAD_COACH', label: 'Head coach' }, { value: 'ASSISTANT_COACH', label: 'Assistant coach' },
    { value: 'PERSONAL_COACH', label: 'Personal coach' }, { value: 'STRENGTH_CONDITIONING_COACH', label: 'Strength and conditioning coach' },
    { value: 'YOUTH_DEVELOPMENT_COACH', label: 'Youth development coach' }, { value: 'GOALKEEPER_COACH', label: 'Goalkeeper coach' },
    { value: 'TACTICAL_VIDEO_ANALYST', label: 'Tactical / video analyst' },
  ],
  BASKETBALL: [
    { value: 'HEAD_COACH', label: 'Head coach' }, { value: 'ASSISTANT_COACH', label: 'Assistant coach' },
    { value: 'PERSONAL_COACH', label: 'Personal coach' }, { value: 'STRENGTH_CONDITIONING_COACH', label: 'Strength and conditioning coach' },
    { value: 'YOUTH_DEVELOPMENT_COACH', label: 'Youth development coach' }, { value: 'GOALKEEPER_COACH', label: 'Goalkeeper coach' },
    { value: 'TACTICAL_VIDEO_ANALYST', label: 'Tactical / video analyst' },
  ],
  HANDBALL: [
    { value: 'HEAD_COACH', label: 'Head coach' }, { value: 'ASSISTANT_COACH', label: 'Assistant coach' },
    { value: 'PERSONAL_COACH', label: 'Personal coach' }, { value: 'STRENGTH_CONDITIONING_COACH', label: 'Strength and conditioning coach' },
    { value: 'YOUTH_DEVELOPMENT_COACH', label: 'Youth development coach' }, { value: 'GOALKEEPER_COACH', label: 'Goalkeeper coach' },
    { value: 'TACTICAL_VIDEO_ANALYST', label: 'Tactical / video analyst' },
  ],
  SWIMMING: [{ value: 'PERSONAL_COACH', label: 'Personal coach' }, { value: 'DRYLAND', label: 'Dryland coach' }],
  TENNIS: [
    { value: 'HEAD_COACH', label: 'Head coach' }, { value: 'ASSISTANT_COACH', label: 'Assistant coach' },
    { value: 'PERSONAL_COACH', label: 'Personal coach' }, { value: 'STRENGTH_CONDITIONING_COACH', label: 'Strength and conditioning coach' },
    { value: 'YOUTH_DEVELOPMENT_COACH', label: 'Youth development coach' }, { value: 'TACTICAL_VIDEO_ANALYST', label: 'Tactical / video analyst' },
  ],
  VOLLEYBALL: [
    { value: 'HEAD_COACH', label: 'Head coach' }, { value: 'ASSISTANT_COACH', label: 'Assistant coach' },
    { value: 'PERSONAL_COACH', label: 'Personal coach' }, { value: 'STRENGTH_CONDITIONING_COACH', label: 'Strength and conditioning coach' },
    { value: 'YOUTH_DEVELOPMENT_COACH', label: 'Youth development coach' }, { value: 'TACTICAL_VIDEO_ANALYST', label: 'Tactical / video analyst' },
  ],
  NETBALL: [
    { value: 'HEAD_COACH', label: 'Head coach' }, { value: 'ASSISTANT_COACH', label: 'Assistant coach' },
    { value: 'PERSONAL_COACH', label: 'Personal coach' }, { value: 'STRENGTH_CONDITIONING_COACH', label: 'Strength and conditioning coach' },
    { value: 'YOUTH_DEVELOPMENT_COACH', label: 'Youth development coach' }, { value: 'TACTICAL_VIDEO_ANALYST', label: 'Tactical / video analyst' },
  ],
};

/** An approved scout's public profile. Contact details are never included. */
export interface ScoutProfile {
  id: string;
  name: string;
  title: ScoutRole;
  organisation: string;
  bio: string;
  sports: SportKey[];
  districts: string[];
  verified: boolean;
  verifiedSince: string | null;
  memberSince: string | null;
  approvedContactRequests: number;
  isMe: boolean;
}

/* ---------- Club staff ---------- */

export async function getOrganizationCoaches(token: string, slug: string): Promise<Coach[]> {
  const { data } = await request<{ data: Coach[] }>(`${orgPath(slug)}/coaches`, undefined, token);
  return data;
}

export async function addCoach(token: string, slug: string, email: string, title: string): Promise<Coach> {
  const { data } = await request<{ data: Coach }>(`${orgPath(slug)}/coaches`, { email, title: title || null }, token);
  return data;
}

export async function removeCoach(token: string, slug: string, coachId: string): Promise<void> {
  await request(`${orgPath(slug)}/coaches/${encodeURIComponent(coachId)}`, undefined, token, 'DELETE');
}

/* ---------- Coaches ---------- */

export async function getCoachSquad(token: string): Promise<CoachSquad[]> {
  const { data } = await request<{ data: CoachSquad[] }>(`${V1}/coach/squad`, undefined, token);
  return data;
}

export async function getCoachNotes(token: string, athleteSlug: string): Promise<{ notes: CoachNote[]; canWrite: boolean }> {
  const { data, meta } = await request<{ data: CoachNote[]; meta: { canWrite: boolean } }>(
    `${V1}/athletes/${encodeURIComponent(athleteSlug)}/coach-notes`, undefined, token,
  );
  return { notes: data, canWrite: meta.canWrite };
}

export async function addCoachNote(token: string, athleteSlug: string, body: string): Promise<CoachNote> {
  const { data } = await request<{ data: CoachNote }>(`${V1}/athletes/${encodeURIComponent(athleteSlug)}/coach-notes`, { body }, token);
  return data;
}

export async function deleteCoachNote(token: string, noteId: string): Promise<void> {
  await request(`${V1}/coach-notes/${encodeURIComponent(noteId)}`, undefined, token, 'DELETE');
}

/** A coach's public profile, with the clubs they coach at. Contact details are never included. */
export interface CoachProfile {
  id: string;
  name: string;
  bio: string;
  sports: SportKey[];
  coachingTypes: CoachTypeSelection[];
  yearsExperience: number | null;
  qualifications: string;
  clubs: { slug: string; name: string; type: OrgType; district: string; verified: boolean; title: string | null; since: string | null }[];
  memberSince: string | null;
  isMe: boolean;
}

/* ---------- Coach profiles ---------- */

export async function getCoachProfile(token: string, coachId: string): Promise<CoachProfile> {
  const { data } = await request<{ data: CoachProfile }>(`${V1}/coaches/${encodeURIComponent(coachId)}`, undefined, token);
  return data;
}

export async function saveCoachProfile(
  token: string,
  profile: { bio: string; sports: SportKey[]; coachingTypes: CoachTypeSelection[]; yearsExperience: number | null; qualifications: string },
): Promise<CoachProfile> {
  const { data } = await request<{ data: CoachProfile }>(`${V1}/me/coach-profile`, { ...profile }, token, 'PUT');
  return data;
}

/* ---------- Scout profiles ---------- */

export async function getScoutProfile(token: string, scoutId: string): Promise<ScoutProfile> {
  const { data } = await request<{ data: ScoutProfile }>(`${V1}/scouts/${encodeURIComponent(scoutId)}`, undefined, token);
  return data;
}

export async function saveScoutProfile(
  token: string,
  profile: { bio: string; sports: SportKey[]; districts: string[] },
): Promise<ScoutProfile> {
  const { data } = await request<{ data: ScoutProfile }>(`${V1}/me/scout-profile`, { ...profile }, token, 'PUT');
  return data;
}

/* ---------- Coach join requests ---------- */

/** A coach's request to join a club. Admins see `coach`; the coach sees `organization`. */
export interface CoachJoinRequest {
  id: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  message: string | null;
  createdAt: string | null;
  respondedAt: string | null;
  coach?: { id: string; name: string; email: string };
  organization?: { slug: string; name: string; type: OrgType; district: string };
}

export async function getMyCoachRequests(token: string): Promise<CoachJoinRequest[]> {
  const { data } = await request<{ data: CoachJoinRequest[] }>(`${V1}/me/coach-requests`, undefined, token);
  return data;
}

export async function askToCoach(token: string, slug: string, message: string): Promise<CoachJoinRequest> {
  const { data } = await request<{ data: CoachJoinRequest }>(`${orgPath(slug)}/coach-requests`, { message: message || null }, token);
  return data;
}

export async function withdrawCoachRequest(token: string, requestId: string): Promise<void> {
  await request(`${V1}/coach-requests/${encodeURIComponent(requestId)}`, undefined, token, 'DELETE');
}

export async function getClubCoachRequests(token: string, slug: string): Promise<CoachJoinRequest[]> {
  const { data } = await request<{ data: CoachJoinRequest[] }>(`${orgPath(slug)}/coach-requests`, undefined, token);
  return data;
}

export async function acceptCoachRequest(token: string, slug: string, requestId: string): Promise<Coach> {
  const { data } = await request<{ data: Coach }>(`${orgPath(slug)}/coach-requests/${encodeURIComponent(requestId)}/accept`, {}, token);
  return data;
}

export async function declineCoachRequest(token: string, slug: string, requestId: string): Promise<void> {
  await request(`${orgPath(slug)}/coach-requests/${encodeURIComponent(requestId)}/decline`, {}, token);
}
