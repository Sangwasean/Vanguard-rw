'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Pencil, Shield, Trash2, UserPlus, X } from 'lucide-react';
import {
  athleteSlugFromInput,
  decideJoinRequest,
  deleteAnnouncement,
  getMyOrganizations,
  getOrganizationRoster,
  inviteToRoster,
  postAnnouncement,
  orgDetailsFrom,
  removeFromRoster,
  updateOrganization,
  type Announcement,
  type RosterEntry,
  type RosterStatus,
} from '@/lib/api-orgs';
import type { Org } from '@/lib/orgs';
import { buttonClass } from '@/lib/ui';
import { formatDate, fullName } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { OrgDetailsForm } from '@/components/orgs/OrgDetailsForm';
import { Empty, Section } from './parts';
import { RegistrarsSection } from '@/components/registrar/RegistrarsSection';
import { CoachesSection } from '@/components/coach/CoachesSection';
import { OrganizerPanel } from './OrganizerPanel';

const STATUS_LABEL: Record<RosterStatus, string> = {
  PENDING: 'Waiting for a response',
  CONFIRMED: 'On roster',
  DECLINED: 'Declined',
  REMOVED: 'Removed',
};

const statusLabel = (entry: RosterEntry) =>
  entry.status === 'PENDING' && entry.initiatedBy === 'GUARDIAN' ? 'Asked to join' : STATUS_LABEL[entry.status];

/** Roster and announcement tools for every organization the signed-in admin manages. */
export function OrgAdminPanel({ token }: { token: string }) {
  const [orgs, setOrgs] = useState<Org[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getMyOrganizations(token)
      .then((list) => {
        if (active) setOrgs(list);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (failed) return <Empty>Could not load your organisations. Refresh the page to try again.</Empty>;
  if (orgs === null) return <p className="text-sm text-mute" role="status">Loading your organisations…</p>;
  if (orgs.length === 0) {
    return <Empty>No organisation is linked to your account yet. A Vanguard administrator links academies and clubs to their admins.</Empty>;
  }

  return (
    <div className="space-y-6">
      {orgs.some((org) => org.verified) ? (
        <Link href="/scout" className={buttonClass('primary', 'md')}>Discover athletes</Link>
      ) : (
        <p className="text-sm text-mute">Athlete discovery opens once Vanguard verifies your organisation.</p>
      )}
      {orgs.map((org) => (
        <OrgTools
          key={org.slug}
          org={org}
          token={token}
          onUpdated={(updated) => setOrgs((list) => (list ?? []).map((o) => (o.slug === updated.slug ? { ...o, ...updated } : o)))}
        />
      ))}
    </div>
  );
}

function OrgTools({ org, token, onUpdated }: { org: Org; token: string; onUpdated: (org: Org) => void }) {
  const [editing, setEditing] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [saved, setSaved] = useState(false);
  const [entries, setEntries] = useState<RosterEntry[] | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>(org.announcements);
  const [invite, setInvite] = useState('');
  const [inviteMessage, setInviteMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [announcementError, setAnnouncementError] = useState('');
  const [busy, setBusy] = useState(false);
  const keepsRoster = org.type !== 'FEDERATION';

  const loadRoster = useCallback(() => {
    getOrganizationRoster(token, org.slug).then(setEntries).catch(() => setEntries([]));
  }, [token, org.slug]);

  useEffect(() => {
    if (keepsRoster) loadRoster();
  }, [keepsRoster, loadRoster]);

  async function sendInvite(event: React.FormEvent) {
    event.preventDefault();
    const athleteSlug = athleteSlugFromInput(invite);
    if (!athleteSlug || busy) return;
    setBusy(true);
    setInviteMessage(null);
    try {
      const entry = await inviteToRoster(token, org.slug, athleteSlug);
      setEntries((current) => [entry, ...(current ?? []).filter((e) => e.id !== entry.id)]);
      setInvite('');
      setInviteMessage({ tone: 'ok', text: `Invitation sent. ${entry.athlete.firstName} joins the roster once the invitation is accepted.` });
    } catch (cause) {
      setInviteMessage({ tone: 'error', text: cause instanceof Error ? cause.message : 'Could not send the invitation.' });
    } finally {
      setBusy(false);
    }
  }

  async function decide(entry: RosterEntry, decision: 'accept' | 'decline') {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await decideJoinRequest(token, org.slug, entry.id, decision);
      setEntries((current) => (current ?? [])
        .map((e) => (e.id === updated.id ? updated : e))
        .filter((e) => e.status === 'PENDING' || e.status === 'CONFIRMED'));
    } catch (cause) {
      setInviteMessage({ tone: 'error', text: cause instanceof Error ? cause.message : 'Could not answer the request. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(entry: RosterEntry) {
    if (busy) return;
    setBusy(true);
    try {
      await removeFromRoster(token, org.slug, entry.id);
      setEntries((current) => (current ?? []).filter((e) => e.id !== entry.id));
    } catch {
      setInviteMessage({ tone: 'error', text: 'Could not update the roster. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function publishAnnouncement(event: React.FormEvent) {
    event.preventDefault();
    if (!announcement.trim() || busy) return;
    setBusy(true);
    setAnnouncementError('');
    try {
      const created = await postAnnouncement(token, org.slug, announcement.trim());
      setAnnouncements((current) => [created, ...current]);
      setAnnouncement('');
    } catch (cause) {
      setAnnouncementError(cause instanceof Error ? cause.message : 'Could not post the announcement.');
    } finally {
      setBusy(false);
    }
  }

  async function removeAnnouncement(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      await deleteAnnouncement(token, org.slug, id);
      setAnnouncements((current) => current.filter((a) => a.id !== id));
    } catch {
      setAnnouncementError('Could not delete the announcement. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const headingId = `org-${org.slug}-h`;

  return (
    <Section icon={Shield} id={headingId} title={org.name} action={<Link href={`/orgs/${org.slug}`} className="text-sm font-semibold text-pitch-dark hover:underline">Public page</Link>}>
      <div className="mb-6 border-b border-line pb-4">
        {editing ? (
          <OrgDetailsForm
            idPrefix={`${headingId}-details`}
            initial={orgDetailsFrom(org)}
            submitLabel="Save details"
            onCancel={() => setEditing(false)}
            onSubmit={async (details) => {
              onUpdated(await updateOrganization(token, org.slug, details));
              setEditing(false);
              setSaved(true);
            }}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-mute">
              {org.followers} followers · {org.rosterCount ?? 0} athletes on the roster
              {saved && <span role="status" className="ml-2 font-semibold text-pitch-dark">Details saved.</span>}
            </p>
            <button type="button" onClick={() => { setSaved(false); setEditing(true); }} className={buttonClass('outline', 'sm')}>
              <Pencil className="h-4 w-4" aria-hidden="true" />Edit details
            </button>
          </div>
        )}
      </div>

      <details className="mb-6" onToggle={(event) => setShowEvents(event.currentTarget.open)}>
        <summary className="cursor-pointer text-sm font-semibold text-pitch-dark">Hosted events and registrations</summary>
        {showEvents && <div className="mt-3"><OrganizerPanel token={token} organizationSlug={org.slug} /></div>}
      </details>

      {keepsRoster && (
        <div>
          <h3 className="mb-2 font-bold">Roster</h3>
          <form onSubmit={(e) => void sendInvite(e)} className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor={`${headingId}-invite`} className="label">Invite an athlete</label>
              <input
                id={`${headingId}-invite`}
                className="field"
                placeholder="Paste a portfolio link"
                value={invite}
                onChange={(e) => setInvite(e.target.value)}
              />
            </div>
            <button type="submit" disabled={busy || !invite.trim()} className={buttonClass('primary', 'md')}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Invite
            </button>
          </form>
          <p className="mt-1 text-xs text-mute">Find athletes in Discover, then paste their portfolio link. The athlete or their guardian decides whether to join.</p>
          {inviteMessage && (
            <p role={inviteMessage.tone === 'error' ? 'alert' : 'status'} className={inviteMessage.tone === 'error' ? 'mt-2 text-sm text-danger' : 'mt-2 text-sm text-pitch-dark'}>
              {inviteMessage.text}
            </p>
          )}
          <div className="mt-3">
            {entries === null ? (
              <p className="text-sm text-mute" role="status">Loading roster…</p>
            ) : entries.length === 0 ? (
              <Empty>No athletes invited yet.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/athletes/${entry.athlete.slug}`} className="font-semibold hover:underline">{fullName(entry.athlete)}</Link>
                      <p className="text-xs text-mute">Age {entry.athlete.age} · {entry.initiatedBy === 'GUARDIAN' ? 'asked' : 'invited'} {formatDate(entry.invitedAt)}</p>
                    </div>
                    <Chip tone={entry.status === 'CONFIRMED' ? 'green' : entry.initiatedBy === 'GUARDIAN' && entry.status === 'PENDING' ? 'sun' : undefined}>{statusLabel(entry)}</Chip>
                    {entry.status === 'PENDING' && entry.initiatedBy === 'GUARDIAN' && (
                      <>
                        <button type="button" disabled={busy} onClick={() => void decide(entry, 'accept')} className={buttonClass('primary', 'sm')}>
                          <Check className="h-4 w-4" aria-hidden="true" />Accept
                        </button>
                        <button type="button" disabled={busy} onClick={() => void decide(entry, 'decline')} className={buttonClass('outline', 'sm')}>
                          <X className="h-4 w-4" aria-hidden="true" />Decline
                        </button>
                      </>
                    )}
                    {(entry.status === 'CONFIRMED' || (entry.status === 'PENDING' && entry.initiatedBy !== 'GUARDIAN')) && (
                      <button type="button" disabled={busy} onClick={() => void remove(entry)} className={buttonClass('ghost', 'sm')}>
                        {entry.status === 'PENDING' ? 'Withdraw' : 'Remove'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {keepsRoster && (
        <div className="mt-6 border-t border-line pt-4">
          <RegistrarsSection token={token} orgSlug={org.slug} orgName={org.name} />
        </div>
      )}

      {keepsRoster && (
        <div className="mt-6 border-t border-line pt-4">
          <CoachesSection token={token} orgSlug={org.slug} orgName={org.name} />
        </div>
      )}

      <div className={keepsRoster ? 'mt-6 border-t border-line pt-4' : ''}>
        <h3 className="mb-2 font-bold">Announcements</h3>
        <form onSubmit={(e) => void publishAnnouncement(e)}>
          <label htmlFor={`${headingId}-announcement`} className="label">New announcement</label>
          <textarea placeholder="e.g. Training moves to 16:00 on Friday this week."
            id={`${headingId}-announcement`}
            className="field min-h-20"
            maxLength={500}
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-xs text-mute">{announcement.length}/500. Shown on your public page.</span>
            <button type="submit" disabled={busy || !announcement.trim()} className={buttonClass('primary', 'sm')}>Post</button>
          </div>
        </form>
        {announcementError && <p role="alert" className="mt-2 text-sm text-danger">{announcementError}</p>}
        {announcements.length > 0 && (
          <ul className="mt-3 space-y-2">
            {announcements.map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-lg bg-chalk p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{a.body}</p>
                  <p className="mt-1 text-xs text-mute">{formatDate(a.date)}</p>
                </div>
                <button type="button" disabled={busy} onClick={() => void removeAnnouncement(a.id)} aria-label="Delete announcement" className="flex h-9 w-9 items-center justify-center rounded-lg text-mute hover:bg-white">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}
