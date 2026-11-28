import { API_BASE_URL, request } from './auth';
import type { Paginated } from './types';

export type ScoutApplicationStatus = 'pending' | 'approved' | 'rejected';
export type ScoutRole = 'SCOUT' | 'COACH' | 'ACADEMY_STAFF' | 'FEDERATION_OFFICIAL';

export const SCOUT_ROLE_LABEL: Record<ScoutRole, string> = {
  SCOUT: 'Scout',
  COACH: 'Coach',
  ACADEMY_STAFF: 'Academy or club staff',
  FEDERATION_OFFICIAL: 'Federation official',
};

export interface ScoutApplicationInput {
  organisation: string;
  scout_role: ScoutRole;
  phone: string;
  reference?: string | null;
  reason: string;
}

export interface ScoutApplication extends ScoutApplicationInput {
  id: number;
  status: ScoutApplicationStatus;
  rejection_reason: string | null;
  reviewed_at: string | null;
  submitted_at: string;
  applicant?: { id: number; name: string | null; email: string };
}

const V1 = `${API_BASE_URL}/api/v1`;

export async function getMyScoutApplication(token: string): Promise<ScoutApplication | null> {
  const { data } = await request<{ data: ScoutApplication | null }>(`${V1}/scout-application`, undefined, token);
  return data;
}

/** Submits a first application, edits a pending one, or resubmits after a rejection. */
export async function submitScoutApplication(token: string, input: ScoutApplicationInput): Promise<ScoutApplication> {
  const { data } = await request<{ data: ScoutApplication }>(`${V1}/scout-application`, { ...input }, token, 'PUT');
  return data;
}

export function listScoutApplications(token: string, status: ScoutApplicationStatus = 'pending'): Promise<Paginated<ScoutApplication>> {
  return request(`${V1}/admin/scout-applications?status=${status}`, undefined, token);
}

export async function approveScoutApplication(token: string, id: number): Promise<ScoutApplication> {
  const { data } = await request<{ data: ScoutApplication }>(`${V1}/admin/scout-applications/${id}/approve`, undefined, token, 'POST');
  return data;
}

export async function rejectScoutApplication(token: string, id: number, reason: string): Promise<ScoutApplication> {
  const { data } = await request<{ data: ScoutApplication }>(`${V1}/admin/scout-applications/${id}/reject`, { reason }, token);
  return data;
}
