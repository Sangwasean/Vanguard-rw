import { API_BASE_URL, request } from './auth';
import type { Org } from './orgs';
import type { AthleteProfile, SportKey } from './types';
import type { AthleteDraftPayload } from './wizard';

const V1 = `${API_BASE_URL}/api/v1`;

export type RegistrarAthleteStatus = 'AWAITING_FAMILY' | 'PUBLISHED' | 'PRIVATE';

/** An athlete as the registrars who manage it see them, with every detail they entered. */
export interface RegistrarAthlete extends AthleteProfile {
  dateOfBirth: string;
  status: RegistrarAthleteStatus;
  /** Only set for athletes this registrar's organisation entered. */
  ownerEmail: string | null;
  managedHere: boolean;
  organization: { slug: string; name: string } | null;
  createdAt: string | null;
}

/** A profile a registrar entered that the family is asked to confirm. */
export interface AthleteClaim {
  slug: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  age: number;
  isMinor: boolean;
  gender: 'MALE' | 'FEMALE';
  district: string;
  sector: string | null;
  sports: { sport: SportKey; isPrimary: boolean; position: string | null; dominantSide: string | null; yearsPlaying: number | null; style: string | null }[];
  milestones: { title: string; sport: SportKey; achievedOn: string }[];
  organization: { slug: string; name: string } | null;
  registrarName: string | null;
  createdAt: string | null;
}

export interface RecordChange {
  id: string;
  action: 'CREATED' | 'UPDATED' | 'CONFIRMED';
  changes: Record<string, unknown>;
  by: { name: string; role: string | null; organization: string | null } | null;
  at: string | null;
}

export interface Registrar {
  id: string;
  name: string;
  email: string;
  appointedAt: string | null;
}

export type RegistrarAthletePayload = AthleteDraftPayload & { organizationSlug?: string; ownerEmail?: string };

/* ---------- Registrars ---------- */

export async function getRegistrarOrganizations(token: string): Promise<Org[]> {
  const { data } = await request<{ data: Org[] }>(`${V1}/registrar/organizations`, undefined, token);
  return data;
}

export async function getRegistrarAthletes(token: string): Promise<RegistrarAthlete[]> {
  const { data } = await request<{ data: RegistrarAthlete[] }>(`${V1}/registrar/athletes`, undefined, token);
  return data;
}

export async function getRegistrarAthlete(token: string, slug: string): Promise<RegistrarAthlete> {
  const { data } = await request<{ data: RegistrarAthlete }>(`${V1}/registrar/athletes/${encodeURIComponent(slug)}`, undefined, token);
  return data;
}

export async function createRegistrarAthlete(token: string, payload: RegistrarAthletePayload): Promise<RegistrarAthlete> {
  const { data } = await request<{ data: RegistrarAthlete }>(`${V1}/registrar/athletes`, { ...payload }, token);
  return data;
}

export async function updateRegistrarAthlete(token: string, slug: string, payload: RegistrarAthletePayload): Promise<RegistrarAthlete> {
  const { data } = await request<{ data: RegistrarAthlete }>(`${V1}/registrar/athletes/${encodeURIComponent(slug)}`, { ...payload }, token, 'PUT');
  return data;
}

/* ---------- Families confirming what a registrar entered ---------- */

export async function getAthleteClaims(token: string): Promise<AthleteClaim[]> {
  const { data } = await request<{ data: AthleteClaim[] }>(`${V1}/me/athlete-claims`, undefined, token);
  return data;
}

export async function confirmAthleteClaim(
  token: string,
  slug: string,
  body: { publish: boolean; guardianRelationship?: 'parent' | 'legal_guardian' },
): Promise<AthleteProfile> {
  const { data } = await request<{ data: AthleteProfile }>(`${V1}/me/athlete-claims/${encodeURIComponent(slug)}/confirm`, { ...body }, token);
  return data;
}

export async function declineAthleteClaim(token: string, slug: string): Promise<void> {
  await request(`${V1}/me/athlete-claims/${encodeURIComponent(slug)}/decline`, undefined, token, 'POST');
}

/* ---------- History ---------- */

export async function getAthleteHistory(token: string, slug: string): Promise<RecordChange[]> {
  const { data } = await request<{ data: RecordChange[] }>(`${V1}/athletes/${encodeURIComponent(slug)}/history`, undefined, token);
  return data;
}

/* ---------- Organisation admins appointing registrars ---------- */

export async function getOrganizationRegistrars(token: string, orgSlug: string): Promise<Registrar[]> {
  const { data } = await request<{ data: Registrar[] }>(`${V1}/organizations/${encodeURIComponent(orgSlug)}/registrars`, undefined, token);
  return data;
}

export async function appointRegistrar(token: string, orgSlug: string, email: string): Promise<Registrar> {
  const { data } = await request<{ data: Registrar }>(`${V1}/organizations/${encodeURIComponent(orgSlug)}/registrars`, { email }, token);
  return data;
}

export async function removeRegistrar(token: string, orgSlug: string, registrarId: string): Promise<void> {
  await request(`${V1}/organizations/${encodeURIComponent(orgSlug)}/registrars/${encodeURIComponent(registrarId)}`, undefined, token, 'DELETE');
}
