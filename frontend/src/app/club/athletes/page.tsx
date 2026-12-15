import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ClubAthletesPage } from '@/components/club/ClubAthletes';

export const metadata: Metadata = { title: 'Athletes & roster' };

export default function ClubAthletesRoute() {
  return (
    <div className="container-page py-8">
      <Suspense>
        <ClubAthletesPage />
      </Suspense>
    </div>
  );
}
