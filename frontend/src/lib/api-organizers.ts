import { API_BASE_URL, request } from './auth';
import type { ApiEvent } from './api-events';
import type { SportKey } from './types';

const V1 = `${API_BASE_URL}/api/v1`;

/** An event organiser's public profile. Contact details are never included. */
export interface OrganizerProfile {
  id: string;
  name: string;
  avatarUrl: string | null;
  organisation: string;
  bio: string;
  sports: SportKey[];
  districts: string[];
  memberSince: string | null;
  isMe: boolean;
}

export interface OrganizerProfilePage {
  profile: OrganizerProfile;
  stats: { eventsHosted: number; upcomingCount: number; athletesRegistered: number };
  upcoming: ApiEvent[];
}

/** Public: anyone can see who runs an event. The token only marks whether it is the viewer's own profile. */
export async function getOrganizerProfile(organizerId: string, token?: string | null): Promise<OrganizerProfilePage> {
  const { data, meta, upcoming } = await request<{ data: OrganizerProfile; meta: OrganizerProfilePage['stats']; upcoming: ApiEvent[] }>(
    `${V1}/organizers/${encodeURIComponent(organizerId)}`, undefined, token ?? undefined,
  );
  return { profile: data, stats: meta, upcoming };
}

export async function saveOrganizerProfile(
  token: string,
  profile: { organisation: string; bio: string; sports: SportKey[]; districts: string[] },
): Promise<OrganizerProfile> {
  const { data } = await request<{ data: OrganizerProfile }>(`${V1}/me/organizer-profile`, { ...profile }, token, 'PUT');
  return data;
}
