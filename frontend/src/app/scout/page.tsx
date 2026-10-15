import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getAthletes } from '@/lib/api';
import { ScoutDashboard } from '@/components/scout/ScoutDashboard';

export const metadata: Metadata = { title: 'Discover talent' };

export default async function ScoutPage() {
  const athletes = await getAthletes();
  return (
    <Suspense fallback={<div className="container-page py-10 text-mute">Loading athletes...</div>}>
      <ScoutDashboard athletes={athletes} />
    </Suspense>
  );
}
