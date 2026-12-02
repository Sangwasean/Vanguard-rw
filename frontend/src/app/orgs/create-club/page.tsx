import type { Metadata } from 'next';
import { Building2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { OrganizationProfileSetup } from '@/components/orgs/OrganizationProfileSetup';

export const metadata: Metadata = { title: 'Create a club or academy profile' };

export default function CreateClubProfilePage() {
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader icon={Building2} eyebrow="Organisation profile" title="Create a club or academy profile" description="Add the organisation’s contact, location, sports, age groups, affiliation and licence details." />
      <OrganizationProfileSetup initialType="CLUB" allowedTypes={['CLUB', 'ACADEMY']} />
    </div>
  );
}
