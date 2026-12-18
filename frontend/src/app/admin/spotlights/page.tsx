import type { Metadata } from 'next';
import { Sparkles } from 'lucide-react';
import { AdminSpotlights } from '@/components/admin/AdminSpotlights';
import { PageHeader } from '@/components/layout/PageHeader';

export const metadata: Metadata = { title: 'Talent spotlight' };

export default function Page() {
  return (
    <div className="container-page py-8">
      <PageHeader
        eyebrow="Admin"
        icon={Sparkles}
        title="Talent spotlight"
        description="Feature athletes who stood out in verified matches. Minors appear only after their family approves, with their last initial."
      />
      <AdminSpotlights />
    </div>
  );
}
