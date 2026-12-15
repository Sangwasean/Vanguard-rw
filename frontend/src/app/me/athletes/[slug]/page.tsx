import type { Metadata } from 'next';
import { AthleteHub } from '@/components/athlete/AthleteHub';

type Props = { params: Promise<{ slug: string }> };

// A family's private view of a child's clubs, schedule and results: keep it out of search.
export const metadata: Metadata = { title: 'Athlete journey', robots: { index: false } };

export default async function AthleteHubPage({ params }: Props) {
  const { slug } = await params;

  return (
    <div className="container-page py-8">
      <AthleteHub slug={slug} />
    </div>
  );
}
