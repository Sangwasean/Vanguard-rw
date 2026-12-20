import type { Metadata } from 'next';
import { CompetitionPage } from '@/components/competitions/CompetitionPage';

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = { title: 'Competition' };

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <CompetitionPage slug={slug} />;
}
