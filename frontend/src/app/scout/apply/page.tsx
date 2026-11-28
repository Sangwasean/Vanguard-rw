import type { Metadata } from 'next';
import { ScoutApplicationForm } from '@/components/scout/ScoutApplicationForm';
import { PageHeader } from '@/components/layout/PageHeader';
import { BadgeCheck } from 'lucide-react';

export const metadata: Metadata = { title: 'Scout verification' };

export default function ScoutApplyPage() {
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader icon={BadgeCheck} title="Scout verification" description="Every scout and coach is checked by our team before they can view athlete portfolios. This keeps young athletes safe." />
      <ScoutApplicationForm />
    </div>
  );
}
