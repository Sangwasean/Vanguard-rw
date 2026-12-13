import type { Metadata } from 'next';
import { fetchPublicEvents } from '@/lib/api-events';
import { getOrgs } from '@/lib/orgs';
import { OrgDirectory } from '@/components/orgs/OrgDirectory';
import { API_BASE_URL } from '@/lib/auth';

export const metadata: Metadata = { title: 'Academies and clubs' };
export const dynamic = 'force-dynamic';

export default async function OrgsPage() {
  const serverApiUrl = process.env.INTERNAL_API_URL?.trim() || API_BASE_URL;
  const [orgs, events] = await Promise.all([getOrgs(serverApiUrl), fetchPublicEvents({}, serverApiUrl)]);
  return <OrgDirectory orgs={orgs} events={events} />;
}
