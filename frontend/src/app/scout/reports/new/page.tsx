import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ScoutingReportForm } from '@/components/scout/ScoutingReportForm';

export const metadata: Metadata = { title: 'Scouting report' };

export default function NewScoutingReportPage() {
  return (
    <Suspense fallback={<div className="container-page py-10 text-mute">Loading...</div>}>
      <ScoutingReportForm />
    </Suspense>
  );
}
