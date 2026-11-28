import type { Metadata } from 'next';
import { AdminOrganizations } from '@/components/admin/AdminOrganizations';
import { PageHeader } from '@/components/layout/PageHeader';
import { Building2 } from 'lucide-react';

export const metadata: Metadata = { title: 'Organisations' };

export default function AdminOrganizationsPage() {
  return (
    <div className="container-page py-8">
      <PageHeader
        eyebrow="Admin"
        icon={Building2}
        title="Organisations"
        description="Create academies, clubs, schools and federations, appoint their administrators, and mark the ones you have checked as verified."
      />
      <AdminOrganizations />
    </div>
  );
}
