import type { Metadata } from 'next';
import { Gamepad2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { MyGames } from '@/components/events/MyGames';

export const metadata: Metadata = { title: 'My games', robots: { index: false } };

export default function MyGamesPage() {
  return (
    <div className="container-page py-8">
      <PageHeader icon={Gamepad2} title="My games" description="Your completed games and individual stats from each match." />
      <MyGames />
    </div>
  );
}
