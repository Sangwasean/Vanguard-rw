import type { Metadata } from 'next';
import { Swords } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { MatchesClient } from '@/components/matches/MatchesClient';
import type { MatchTab } from '@/lib/api-matches';
import { SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';

export const metadata: Metadata = { title: 'Matches' };

type Props = { searchParams: Promise<{ tab?: string; sport?: string; q?: string }> };

const TABS: MatchTab[] = ['upcoming', 'live', 'results'];

export default async function MatchesPage({ searchParams }: Props) {
  const { tab, sport, q } = await searchParams;

  return (
    <div className="container-page py-8">
      <PageHeader icon={Swords} title="Matches" description="Upcoming fixtures, live scores and results with full box scores from clubs across Rwanda." />
      <MatchesClient
        initial={{
          tab: TABS.includes(tab as MatchTab) ? (tab as MatchTab) : 'upcoming',
          sport: sport && sport in SPORT_CONFIG ? (sport as SportKey) : '',
          q: (q ?? '').slice(0, 80),
        }}
      />
    </div>
  );
}
