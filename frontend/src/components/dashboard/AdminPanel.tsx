'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, IdCard, ShieldCheck, Users } from 'lucide-react';
import { getAdminOverview, type AdminOverview } from '@/lib/api-admin';
import { ROLE_LABEL, type RoleKey } from '@/lib/session';
import { formatDate } from '@/lib/utils';
import { Empty, Section, StatCard } from './parts';

const DOCUMENT_LABEL: Record<string, string> = {
  NATIONAL_ID: 'National ID',
  BIRTH_CERTIFICATE: 'Birth certificate',
  SCHOOL_ID: 'School ID',
  PASSPORT: 'Passport',
};

/** The platform admin's dashboard: real totals and the queues waiting for a decision. */
export function AdminPanel({ token }: { token: string }) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getAdminOverview(token)
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (failed) return <Empty>Could not load the platform overview. Refresh the page to try again.</Empty>;
  if (!overview) return <p className="text-sm text-mute" role="status">Loading the platform overview…</p>;

  const { counts } = overview;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Scouts waiting" value={counts.pendingScoutApplications} />
        <StatCard label="IDs waiting" value={counts.pendingVerifications} />
        <StatCard label="Published athletes" value={counts.publishedAthletes} />
        <StatCard label="Upcoming events" value={counts.upcomingEvents} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={ShieldCheck} id="admin-scouts-h" title="Scout applications" action={<QueueLink href="/admin/scouts" />}>
          {overview.pendingScoutApplications.length === 0 ? (
            <Empty>No applications waiting.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {overview.pendingScoutApplications.map((application) => (
                <li key={application.id} className="py-2 first:pt-0 last:pb-0">
                  <p className="font-semibold">{application.name}</p>
                  <p className="text-sm text-mute">{application.organisation} · {formatDate(application.submittedAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section icon={IdCard} id="admin-ids-h" title="ID verifications" action={<QueueLink href="/admin/verifications" />}>
          {overview.pendingVerifications.length === 0 ? (
            <Empty>No documents waiting.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {overview.pendingVerifications.map((verification) => (
                <li key={verification.id} className="py-2 first:pt-0 last:pb-0">
                  <p className="font-semibold">{verification.athleteName}</p>
                  <p className="text-sm text-mute">
                    {DOCUMENT_LABEL[verification.documentType] ?? verification.documentType} · {formatDate(verification.submittedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={Users} id="admin-users-h" title={`Accounts (${counts.users})`}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {(Object.keys(ROLE_LABEL) as RoleKey[]).map((role) => (
              <div key={role} className="flex justify-between gap-2">
                <dt className="text-mute">{ROLE_LABEL[role]}</dt>
                <dd className="font-semibold">{counts.usersByRole[role] ?? 0}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-2">
              <dt className="text-mute">Not set up yet</dt>
              <dd className="font-semibold">{counts.usersByRole.NONE ?? 0}</dd>
            </div>
          </dl>
        </Section>

        <Section icon={Building2} id="admin-orgs-h" title="Organisations" action={<QueueLink href="/admin/organizations" label="Manage" />}>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-mute">Organisations</dt><dd className="font-semibold">{counts.organizations}</dd></div>
            <div className="flex justify-between"><dt className="text-mute">Verified organisations</dt><dd className="font-semibold">{counts.verifiedOrganizations}</dd></div>
            <div className="flex justify-between"><dt className="text-mute">ID-verified athletes</dt><dd className="font-semibold">{counts.verifiedAthletes}</dd></div>
          </dl>
        </Section>
      </div>
    </div>
  );
}

function QueueLink({ href, label = 'Open queue' }: { href: string; label?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-pitch-dark hover:underline">
      {label}<ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}
