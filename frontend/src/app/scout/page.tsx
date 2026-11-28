import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ScoutDashboard } from '@/components/scout/ScoutDashboard';

export const metadata: Metadata = { title: 'Discover talent' };

export default function ScoutPage() {
  return (
    <Suspense fallback={<div className="container-page py-10 text-mute">Loading athletes...</div>}>
      <ScoutDashboard />
    </Suspense>
  );
}
