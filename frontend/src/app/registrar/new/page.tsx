'use client';

import { UserRoundPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RegistrarGate } from '@/components/registrar/RegistrarGate';
import { RegistrarAthleteForm } from '@/components/registrar/RegistrarAthleteForm';

export default function RegisterAthletePage() {
  return (
    <div className="container-page max-w-4xl py-8">
      <PageHeader
        icon={UserRoundPlus}
        eyebrow="Registrar"
        title="Register an athlete"
        description="Enter the athlete’s checked details for your club. We email the family to confirm before anything is published."
      />
      <RegistrarGate>{(token) => <RegistrarAthleteForm token={token} />}</RegistrarGate>
    </div>
  );
}
