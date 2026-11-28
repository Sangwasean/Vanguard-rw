import type { Metadata } from 'next';
import Link from 'next/link';
import { MyPasses } from '@/components/events/MyPasses';
import { buttonClass } from '@/lib/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { Ticket } from 'lucide-react';

export const metadata: Metadata = { title: 'My passes', robots: { index: false } };

export default function MyPassesPage() {
  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Ticket}
        title="My passes"
        description="Passes are saved on this phone, so they open even with no signal at the gate."
        actions={<Link href="/events" className={buttonClass('outline', 'md')}>Find more events</Link>}
      />
      <MyPasses />
    </div>
  );
}
