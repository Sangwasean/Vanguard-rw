'use client';

import { ClipboardList } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RegistrarGate } from '@/components/registrar/RegistrarGate';
import { RegistrarAthleteList } from '@/components/registrar/RegistrarAthleteList';

export default function RegistrarAthletesPage() {
  return (
    <div className="container-page py-8">
      <PageHeader
        icon={ClipboardList}
        eyebrow="Registrar"
        title="Athletes"
        description="Athletes on your organisation’s confirmed roster. Use Discover athletes to browse published profiles across Vanguard."
      />
      <RegistrarGate>{(token) => <section className="panel p-5"><RegistrarAthleteList token={token} /></section>}</RegistrarGate>
    </div>
  );
}
