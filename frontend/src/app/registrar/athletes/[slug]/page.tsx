import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RegistrarAthletePage } from '@/components/registrar/RegistrarAthletePage';

export const metadata: Metadata = { title: 'Athlete record', robots: { index: false } };

type Props = { params: Promise<{ slug: string }> };

export default async function RegistrarAthleteRoute({ params }: Props) {
  const { slug } = await params;
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 md:px-6">
      <Suspense fallback={<p className="text-mute" role="status">Loading athlete…</p>}>
        <RegistrarAthletePage slug={slug} />
      </Suspense>
    </div>
  );
}
