import type { Metadata } from 'next';
import { CoachProfileView } from '@/components/coach/CoachProfileView';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: 'Coach profile', robots: { index: false } };

/** Loaded in the browser with the viewer's token; only signed-in members see coaches on a club's staff. */
export default async function CoachProfilePage({ params }: Props) {
  const { id } = await params;
  return (
    <div className="container-page py-8">
      <CoachProfileView coachId={id} />
    </div>
  );
}
