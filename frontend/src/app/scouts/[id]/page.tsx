import type { Metadata } from 'next';
import { ScoutProfileView } from '@/components/scout/ScoutProfileView';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: 'Scout profile', robots: { index: false } };

/** Loaded in the browser with the viewer's token; only signed-in members see approved scouts. */
export default async function ScoutProfilePage({ params }: Props) {
  const { id } = await params;
  return (
    <div className="container-page py-8">
      <ScoutProfileView scoutId={id} />
    </div>
  );
}
