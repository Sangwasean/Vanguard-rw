import type { Metadata } from 'next';
import { CompetitionPage } from '@/components/competitions/CompetitionPage';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ season?: string }> };

export const metadata: Metadata = { title: 'Competition' };

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, { season }] = await Promise.all([params, searchParams]);
  const initialSeason = season && /^\d+$/.test(season) ? season : undefined;
  return <CompetitionPage key={`${slug}:${initialSeason ?? ''}`} slug={slug} initialSeason={initialSeason} />;
}
