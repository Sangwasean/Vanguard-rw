import type { Metadata } from 'next';
import { fetchPublicEvents } from '@/lib/api-events';
import { getOrgs } from '@/lib/orgs';
import { OrgDirectory } from '@/components/orgs/OrgDirectory';

export const metadata: Metadata = { title: 'Academies and clubs' };

export default async function OrgsPage() {
  const [orgs, events] = await Promise.all([getOrgs(), fetchPublicEvents()]);
  return <OrgDirectory orgs={orgs} events={events} />;
}