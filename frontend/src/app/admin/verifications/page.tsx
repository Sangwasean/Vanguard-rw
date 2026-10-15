import type { Metadata } from 'next';
import { getPendingVerifications } from '@/lib/api';
import { VerificationQueue } from '@/components/admin/VerificationQueue';

export const metadata: Metadata = { title: 'Verification queue' };

// In production, protect this route with middleware: role SUPER_ADMIN only.
export default async function VerificationsPage() {
  return (
    <div className="container-page py-6">
      <h1 className="text-3xl font-extrabold">Verification queue</h1>
      <p className="mb-4 mt-1 max-w-prose text-sm text-mute">
        Compare the date of birth on the profile with the document. Approving adds the ID verified badge and locks the date of birth.
      </p>
      <VerificationQueue items={await getPendingVerifications()} />
    </div>
  );
}
