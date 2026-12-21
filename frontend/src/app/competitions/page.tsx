import type { Metadata } from 'next';
import { CompetitionsList } from '@/components/competitions/CompetitionsList';

export const metadata: Metadata = { title: 'Competitions', description: 'Youth leagues, tournaments and cups in Rwanda, with tables from verified matches.' };

export default function Page() {
  return <CompetitionsList />;
}
