import type { Metadata } from 'next';
import { VerificationQueue } from '@/components/admin/VerificationQueue';
import { PageHeader } from '@/components/layout/PageHeader';
import { IdCard } from 'lucide-react';

export const metadata: Metadata = { title: 'Verification queue' };

/** The API restricts the queue to SUPER_ADMIN accounts; the component shows everyone else a notice. */
export default function VerificationsPage() {
  return (
    <div className="container-page py-8">
      <PageHeader
        eyebrow="Admin"
        icon={IdCard}
        title="ID verifications"
        description="Compare the date of birth on the profile with the document. Approving adds the ID verified badge."
      />
      <VerificationQueue />
    </div>
  );
}
