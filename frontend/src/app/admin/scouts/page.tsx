import type { Metadata } from 'next';
import { ScoutApprovals } from '@/components/admin/ScoutApprovals';
import { PageHeader } from '@/components/layout/PageHeader';
import { ShieldCheck } from 'lucide-react';

export const metadata: Metadata = { title: 'Scout approvals' };

export default function ScoutApprovalsPage() {
  return (
    <div className="container-page py-8">
      <PageHeader
        eyebrow="Admin"
        icon={ShieldCheck}
        title="Scout approvals"
        description="Check the club or organisation and phone number before approving. Approved scouts can search athlete portfolios, so reject anyone you cannot confirm."
      />
      <ScoutApprovals />
    </div>
  );
}
