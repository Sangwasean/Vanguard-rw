'use client';

import { ShieldCheck } from 'lucide-react';
import { AdminPanel } from '@/components/dashboard/AdminPanel';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSession } from '@/lib/session';

export default function AdminPage() {
  const { accessToken } = useSession();

  return (
    <div className="container-page space-y-6 py-8">
      <PageHeader
        icon={ShieldCheck}
        title="Super Admin portal"
        description="Review scout applications, verify athlete IDs, and manage organisations."
      />
      {accessToken && <AdminPanel token={accessToken} />}
    </div>
  );
}
