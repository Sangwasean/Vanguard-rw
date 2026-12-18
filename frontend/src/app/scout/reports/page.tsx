import type { Metadata } from 'next';
import { ScoutingReports } from '@/components/scout/ScoutingReports';

export const metadata: Metadata = { title: 'Scouting reports' };

export default function ScoutingReportsPage() {
  return <ScoutingReports />;
}
