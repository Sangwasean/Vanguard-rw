'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, ShieldCheck } from 'lucide-react';
import { createOrganization, getAdminOrganizations, setOrganizationVerified, type AdminOrganization } from '@/lib/api-admin';
import { ORG_TYPE_LABEL } from '@/lib/orgs';
import { apiRole, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { EMPTY_ORG_DETAILS, OrgDetailsForm } from '@/components/orgs/OrgDetailsForm';

/** Platform admin list of every organization, with a create form and verification toggles. */
export function AdminOrganizations() {
  const { apiUser, accessToken, ready } = useSession();
  const isAdmin = apiRole(apiUser) === 'SUPER_ADMIN';
  const [organizations, setOrganizations] = useState<AdminOrganization[] | null>(null);
  const [failed, setFailed] = useState('');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState('');
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!accessToken) return;
    setFailed('');
    getAdminOrganizations(accessToken)
      .then(setOrganizations)
      .catch((cause) => setFailed(cause instanceof Error ? cause.message : 'Could not load organisations.'));
  }, [accessToken]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  if (!ready) return <p role="status" className="text-mute">Loading your account…</p>;

  if (!accessToken || !isAdmin) {
    return (
      <div className="panel p-6">
        <h2 className="text-xl font-bold">Platform admins only</h2>
        <p className="mt-1 text-sm text-mute">Sign in with a platform admin account to manage organisations.</p>
        <Link href="/dashboard" className={buttonClass('primary', 'md', 'mt-4')}>Back to dashboard</Link>
      </div>
    );
  }

  async function toggleVerified(organization: AdminOrganization) {
    if (!accessToken || busySlug) return;
    setBusySlug(organization.slug);
    try {
      const updated = await setOrganizationVerified(accessToken, organization.slug, !organization.verified);
      setOrganizations((list) => (list ?? []).map((o) => (o.slug === updated.slug ? updated : o)));
    } catch (cause) {
      setFailed(cause instanceof Error ? cause.message : 'Could not update verification.');
    } finally {
      setBusySlug(null);
    }
  }

  return (
    <div className="space-y-6">
      {creating ? (
        <section className="panel p-4" aria-labelledby="create-org-h">
          <h2 id="create-org-h" className="mb-4 text-xl font-bold">New organisation</h2>
          <OrgDetailsForm
            idPrefix="create-org"
            initial={EMPTY_ORG_DETAILS}
            submitLabel="Create organisation"
            withAdminEmail
            onCancel={() => setCreating(false)}
            onSubmit={async (details, adminEmail) => {
              const organization = await createOrganization(accessToken, details, adminEmail);
              setCreating(false);
              setCreated(`${organization.name} was created. ${adminEmail} can now manage it from their dashboard.`);
              load();
            }}
          />
        </section>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {created ? <p role="status" className="rounded-lg bg-pitch-soft p-3 text-sm">{created}</p> : <span />}
          <button type="button" onClick={() => { setCreated(''); setCreating(true); }} className={buttonClass('primary', 'md')}>
            <Plus className="h-4 w-4" aria-hidden="true" />New organisation
          </button>
        </div>
      )}

      {failed && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{failed}</p>}

      {organizations === null ? (
        <p role="status" className="text-mute">Loading organisations…</p>
      ) : organizations.length === 0 ? (
        <p className="panel p-6 text-sm text-mute">No organisations yet. Create the first one above.</p>
      ) : (
        <ul className="space-y-3">
          {organizations.map((organization) => (
            <li key={organization.slug} className="panel flex flex-wrap items-start gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/orgs/${organization.slug}`} className="text-lg font-bold hover:underline">{organization.name}</Link>
                  <Chip>{ORG_TYPE_LABEL[organization.type]}</Chip>
                  {organization.verified && <Chip tone="green">Verified</Chip>}
                </div>
                <p className="mt-1 text-sm text-mute">
                  {organization.district}, {organization.province} · {organization.rosterCount} athletes · {organization.followers} followers · created {formatDate(organization.createdAt)}
                </p>
                <p className="mt-1 text-sm">
                  {organization.admins.length
                    ? <>Admins: {organization.admins.map((admin) => `${admin.name} (${admin.email})`).join(', ')}</>
                    : <span className="text-danger">No administrator</span>}
                </p>
              </div>
              <button
                type="button"
                disabled={busySlug !== null}
                onClick={() => void toggleVerified(organization)}
                className={buttonClass(organization.verified ? 'outline' : 'primary', 'sm')}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {busySlug === organization.slug ? 'Saving…' : organization.verified ? 'Remove verification' : 'Mark verified'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
