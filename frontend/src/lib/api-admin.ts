import { API_BASE_URL, request } from './auth';
import type { OrgDetails } from './api-orgs';
import type { Org, OrgType } from './orgs';
import type { RoleKey } from './session';

/* Platform administration endpoints. Every call needs a SUPER_ADMIN token. */

const ADMIN = `${API_BASE_URL}/api/v1/admin`;

export interface AdminOverview {
  counts: {
    pendingScoutApplications: number;
    pendingVerifications: number;
    users: number;
    usersByRole: Record<RoleKey | 'NONE', number>;
    publishedAthletes: number;
    verifiedAthletes: number;
    upcomingEvents: number;
    organizations: number;
    verifiedOrganizations: number;
  };
  pendingScoutApplications: { id: string; name: string; organisation: string; submittedAt: string }[];
  pendingVerifications: { id: string; athleteName: string; documentType: string; submittedAt: string }[];
}

export interface AdminOrganization {
  id: string;
  slug: string;
  name: string;
  type: OrgType;
  district: string;
  province: string;
  verified: boolean;
  rosterCount: number;
  followers: number;
  createdAt: string;
  admins: { id: string; name: string; email: string }[];
}

export async function getAdminOverview(token: string): Promise<AdminOverview> {
  const { data } = await request<{ data: AdminOverview }>(`${ADMIN}/overview`, undefined, token);
  return data;
}

export async function getAdminOrganizations(token: string): Promise<AdminOrganization[]> {
  const { data } = await request<{ data: AdminOrganization[] }>(`${ADMIN}/organizations`, undefined, token);
  return data;
}

export async function setOrganizationVerified(token: string, slug: string, verified: boolean): Promise<AdminOrganization> {
  const { data } = await request<{ data: AdminOrganization }>(
    `${ADMIN}/organizations/${encodeURIComponent(slug)}/verification`, { verified }, token, 'PUT',
  );
  return data;
}

/** Creates an organization and makes the existing account with `adminEmail` its administrator. */
export async function createOrganization(token: string, details: OrgDetails, adminEmail: string): Promise<Org> {
  const { data } = await request<{ data: Org }>(`${API_BASE_URL}/api/v1/organizations`, { ...details, adminEmail }, token);
  return data;
}
