'use client';

import { useCallback, useId, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ExternalLink, Megaphone, Settings2, Trash2 } from 'lucide-react';
import { deleteAnnouncement, orgDetailsFrom, postAnnouncement, updateOrganization, type Announcement } from '@/lib/api-orgs';
import { buttonClass } from '@/lib/ui';
import { cn, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { OrgDetailsForm } from '@/components/orgs/OrgDetailsForm';
import { RegistrarsSection } from '@/components/registrar/RegistrarsSection';
import { CoachesSection } from '@/components/coach/CoachesSection';
import { OrganizerPanel } from '@/components/dashboard/OrganizerPanel';
import { ClubScope, ClubSwitcher, relativeTime, type ClubContext } from './ClubScope';

type Tab = 'details' | 'staff' | 'announcements' | 'events';
const TABS: { key: Tab; label: string }[] = [
  { key: 'details', label: 'Club details' },
  { key: 'staff', label: 'Staff' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'events', label: 'Events' },
];

/** Everything about running the club that is not the roster: its public details, staff, announcements and events. */
export function ClubManagePage() {
  return <ClubScope>{(club) => <ClubManage key={club.org.slug} club={club} />}</ClubScope>;
}

function ClubManage({ club }: { club: ClubContext }) {
  const { token, org } = club;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requested = searchParams.get('tab') as Tab | null;
  const keepsRoster = org.type !== 'FEDERATION';
  const tabs = TABS.filter((item) => keepsRoster || item.key !== 'staff');
  const tab: Tab = requested && tabs.some((item) => item.key === requested) ? requested : 'details';

  const selectTab = useCallback((next: Tab) => {
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  }, [pathname, router]);

  return (
    <>
      <PageHeader
        icon={Settings2}
        eyebrow={org.name}
        title="Club management"
        description="Your public club page, the staff who work with you, announcements and the events you host."
        actions={(
          <>
            <ClubSwitcher club={club} />
            <Link href={`/orgs/${org.slug}`} className={buttonClass('outline', 'md')}>Public page<ExternalLink className="size-4" aria-hidden="true" /></Link>
          </>
        )}
      />

      <div role="tablist" aria-label="Club management sections" className="mb-4 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1">
        {tabs.map((item) => (
          <button key={item.key} type="button" role="tab" id={`manage-tab-${item.key}`} aria-selected={tab === item.key} aria-controls="manage-panel"
            onClick={() => selectTab(item.key)}
            className={cn('min-h-[44px] flex-1 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors',
              tab === item.key ? 'bg-pitch text-white shadow-sm' : 'text-ink/75 hover:bg-chalk')}>
            {item.label}
          </button>
        ))}
      </div>

      <section role="tabpanel" id="manage-panel" aria-labelledby={`manage-tab-${tab}`}>
        {tab === 'details' && <DetailsTab club={club} />}
        {tab === 'staff' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5 sm:p-6"><RegistrarsSection token={token} orgSlug={org.slug} orgName={org.name} /></div>
            <div className="card p-5 sm:p-6"><CoachesSection token={token} orgSlug={org.slug} orgName={org.name} /></div>
          </div>
        )}
        {tab === 'announcements' && <AnnouncementsTab token={token} orgSlug={org.slug} initial={org.announcements} />}
        {tab === 'events' && <OrganizerPanel token={token} organizationSlug={org.slug} />}
      </section>
    </>
  );
}

function DetailsTab({ club }: { club: ClubContext }) {
  const { token, org } = club;
  const id = useId();
  const [saved, setSaved] = useState(false);

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Public details</h2>
          <p className="text-sm text-mute">Families, athletes and scouts see these on your club page.</p>
        </div>
        {saved && <p role="status" className="rounded-full bg-pitch-soft px-3 py-1 text-sm font-semibold text-pitch-dark">Details saved</p>}
      </div>
      <OrgDetailsForm
        idPrefix={`${id}-details`}
        initial={orgDetailsFrom(org)}
        submitLabel="Save details"
        onSubmit={async (details) => {
          await updateOrganization(token, org.slug, details);
          setSaved(true);
          club.reloadClubs();
        }}
      />
    </div>
  );
}

function AnnouncementsTab({ token, orgSlug, initial }: { token: string; orgSlug: string; initial: Announcement[] }) {
  const id = useId();
  const [announcements, setAnnouncements] = useState(initial);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const created = await postAnnouncement(token, orgSlug, text.trim());
      setAnnouncements((current) => [created, ...current]);
      setText('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The announcement could not be posted.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(announcementId: string) {
    setBusy(true);
    setError('');
    try {
      await deleteAnnouncement(token, orgSlug, announcementId);
      setAnnouncements((current) => current.filter((item) => item.id !== announcementId));
    } catch {
      setError('The announcement could not be deleted. Try again.');
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <form onSubmit={(event) => void publish(event)} className="card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Megaphone className="size-5 text-pitch" aria-hidden="true" />New announcement</h2>
        <p className="mt-0.5 text-sm text-mute">Shown on your club page and to everyone who follows your club.</p>
        <label htmlFor={`${id}-text`} className="sr-only">Announcement</label>
        <textarea id={`${id}-text`} className="field mt-4 min-h-32" maxLength={500} value={text} onChange={(event) => setText(event.target.value)}
          placeholder="e.g. Training moves to 16:00 on Friday this week." />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-mute">{text.length}/500</span>
          <button type="submit" disabled={busy || !text.trim()} className={buttonClass('primary', 'md')}>Post announcement</button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      </form>

      <section className="card p-5 sm:p-6" aria-labelledby={`${id}-list`}>
        <h2 id={`${id}-list`} className="text-lg font-bold">Posted</h2>
        {announcements.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line bg-chalk/60 p-4 text-sm text-mute">Nothing posted yet. Share training changes, tryout dates or results.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {announcements.map((item) => (
              <li key={item.id} className="rounded-xl bg-chalk p-3">
                <p className="whitespace-pre-line text-sm">{item.body}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-mute" title={formatDate(item.date, true)}>{relativeTime(item.date)}</p>
                  {deleting === item.id ? (
                    <span className="flex items-center gap-1">
                      <button type="button" onClick={() => setDeleting(null)} className={buttonClass('ghost', 'sm')}>Keep</button>
                      <button type="button" disabled={busy} onClick={() => void remove(item.id)} className={buttonClass('danger', 'sm')}>Delete</button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setDeleting(item.id)} aria-label="Delete announcement" className="grid size-9 place-items-center rounded-lg text-mute hover:bg-white hover:text-danger">
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
