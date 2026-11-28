import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RankingsPage } from '@/components/rankings/RankingsPage';

export const metadata: Metadata = { title: 'Rankings', robots: { index: false } };

export default function Rankings() {
  return (
    <Suspense fallback={<div className="container-page py-10 text-mute" role="status">Loading rankings…</div>}>
      <RankingsPage />
    </Suspense>
  );
}
