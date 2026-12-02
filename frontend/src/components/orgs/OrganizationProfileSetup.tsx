'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Building2 } from 'lucide-react';
import { OrgDetailsForm, EMPTY_ORG_DETAILS } from '@/components/orgs/OrgDetailsForm';
import { createOrganizationProfile, type OrgDetails } from '@/lib/api-orgs';
import type { Org, OrgType } from '@/lib/orgs';
import { apiRole, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

export function OrganizationProfileSetup({ initialType, allowedTypes }: { initialType: OrgType; allowedTypes: OrgType[] }) {
  const { apiUser, accessToken } = useSession();
  const [created, setCreated] = useState<Org | null>(null);

  if (!apiUser || !accessToken) {
    return <p className="panel p-5">Sign in with a verified account to create an organisation profile.</p>;
  }

  if (apiRole(apiUser) !== 'ORG_ADMIN') {
    return <p className="panel p-5">Organisation profiles are created from the matching organisation setup option.</p>;
  }

  if (created) {
    return (
      <section className="panel p-6">
        <BadgeCheck className="size-9 text-pitch" aria-hidden="true" />
        <h2 className="mt-3 text-2xl font-extrabold">Profile created</h2>
        <p className="mt-2 text-sm text-mute">{created.name} is listed as unverified while Vanguard reviews its details. Coaches and players can be added from the organisation profile.</p>
        <Link href={`/orgs/${created.slug}`} className={buttonClass('primary', 'md', 'mt-5')}>View organisation profile</Link>
      </section>
    );
  }

  const initial: OrgDetails = { ...EMPTY_ORG_DETAILS, type: initialType, country: 'Rwanda', contactEmail: apiUser.email };

  return (
    <div className="panel p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <Building2 className="mt-1 size-5 shrink-0 text-pitch" aria-hidden="true" />
        <div>
          <h2 className="text-xl font-bold">Organisation details</h2>
          <p className="mt-1 text-sm text-mute">Your account email will administer this profile. Verification is reviewed separately.</p>
        </div>
      </div>
      <OrgDetailsForm
        idPrefix="new-org"
        initial={initial}
        allowedTypes={allowedTypes}
        showContactFields
        submitLabel="Create profile"
        onSubmit={async (details) => setCreated(await createOrganizationProfile(accessToken, details))}
      />
    </div>
  );
}
