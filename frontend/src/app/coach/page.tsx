'use client';

import { UsersRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { CoachGate } from '@/components/coach/CoachGate';
import { CoachSquadList } from '@/components/coach/CoachSquadList';

export default function CoachSquadPage() {
  return (
    <div className="container-page py-8">
      <PageHeader
        icon={UsersRound}
        eyebrow="Coach"
        title="My squad"
        description="Athletes at the clubs you coach for. Open an athlete to see their statistics and keep notes that their family can read."
      />
      <CoachGate>{(token) => <section className="panel p-5"><CoachSquadList token={token} /></section>}</CoachGate>
    </div>
  );
}
