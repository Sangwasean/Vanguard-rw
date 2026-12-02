import type { Metadata } from 'next';
import { Landmark } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { OrganizationProfileSetup } from '@/components/orgs/OrganizationProfileSetup';

export const metadata: Metadata = { title: 'Create an organisation profile' };

export default function CreateFederationProfilePage() {
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader icon={Landmark} eyebrow="Sports organisation" title="Create an organisation profile" description="Create a larger sports body profile, such as a federation or national association." />
      <OrganizationProfileSetup initialType="FEDERATION" allowedTypes={['FEDERATION']} />
    </div>
  );
}
