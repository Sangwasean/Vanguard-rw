'use client';

import Link from 'next/link';
import { ClipboardList, UserRoundPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RegistrarGate } from '@/components/registrar/RegistrarGate';
import { RegistrarAthleteList } from '@/components/registrar/RegistrarAthleteList';
import { buttonClass } from '@/lib/ui';

export default function RegistrarAthletesPage() {
  return (
    <div className="container-page py-8">
      <PageHeader
        icon={ClipboardList}
        eyebrow="Registrar"
        title="Athletes"
        description="Athletes you entered for your club, and athletes on its confirmed roster. Families confirm every profile before it is published."
        actions={<Link href="/registrar/new" className={buttonClass('primary', 'md')}><UserRoundPlus className="size-4" aria-hidden="true" />Register an athlete</Link>}
      />
      <RegistrarGate>{(token) => <section className="panel p-5"><RegistrarAthleteList token={token} /></section>}</RegistrarGate>
    </div>
  );
}
