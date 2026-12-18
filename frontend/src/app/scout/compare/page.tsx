import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PlayerComparison } from '@/components/scout/PlayerComparison';

export const metadata: Metadata = { title: 'Compare players' };

export default function ComparePlayersPage() {
  return (
    <Suspense fallback={<div className="container-page py-10 text-mute">Loading...</div>}>
      <PlayerComparison />
    </Suspense>
  );
}
