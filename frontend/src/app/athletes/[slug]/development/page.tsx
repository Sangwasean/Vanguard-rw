import type { Metadata } from 'next';
import { DevelopmentDashboard } from '@/components/coach/DevelopmentDashboard';

type Props = { params: Promise<{ slug: string }> };

// Private to the family and the athlete's club: keep it out of search and never put the athlete's name in metadata.
export const metadata: Metadata = { title: 'Development', robots: { index: false } };

export default async function DevelopmentPage({ params }: Props) {
  const { slug } = await params;
  return <DevelopmentDashboard slug={slug} />;
}
