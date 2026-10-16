import type { Metadata } from 'next';
import { getAthletes, getEvents } from '@/lib/api';
import { getOrgs } from '@/lib/orgs';
import { OrgDirectory } from '@/components/orgs/OrgDirectory';

export const metadata: Metadata = { title: 'Academies and clubs' };

export default async function OrgsPage() {
  const [orgs, athletes, events] = await Promise.all([getOrgs(), getAthletes(), getEvents()]);
  return <OrgDirectory orgs={orgs} athletes={athletes} events={events} />;
}