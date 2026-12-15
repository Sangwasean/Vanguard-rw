'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Check, Inbox, Loader2, MailPlus, Search, Send, UserMinus, UserPlus, UsersRound, X } from 'lucide-react';
import { athleteSlugFromInput, decideJoinRequest, getOrganizationRoster, inviteToRoster, removeFromRoster, type RosterEntry } from '@/lib/api-orgs';
import { SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn, formatDate, fullName } from '@/lib/utils';
import { NoticeCard, PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { SelectField } from '@/components/ui/SelectField';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { ClubScope, ClubSwitcher, RankPill, relativeTime, type ClubContext } from './ClubScope';

type Tab = 'requests' | 'roster' | 'invitations';
type Sort = 'name' | 'rank' | 'recent';

const isRequest = (entry: RosterEntry) => entry.status === 'PENDING' && entry.initiatedBy === 'GUARDIAN';
const isInvitation = (entry: RosterEntry) => entry.status === 'PENDING' && entry.initiatedBy !== 'GUARDIAN';

/** The club admin's athletes page: join requests to answer, the confirmed roster, and invitations sent. */
export function ClubAthletesPage() {
  return <ClubScope>{(club) => <ClubAthletes key={club.org.slug} club={club} />}</ClubScope>;
}

function ClubAthletes({ club }: { club: ClubContext }) {
  const { token, org } = club;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [entries, setEntries] = useState<RosterEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const keepsRoster = org.type !== 'FEDERATION';

  useEffect(() => {
    if (!keepsRoster) return;
    let active = true;
    getOrganizationRoster(token, org.slug)
      .then((list) => { if (active) { setEntries(list); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token, org.slug, keepsRoster, reload]);

  const requests = useMemo(() => entries?.filter(isRequest) ?? [], [entries]);
  const roster = useMemo(() => entries?.filter((entry) => entry.status === 'CONFIRMED') ?? [], [entries]);
  const invitations = useMemo(() => entries?.filter((entry) => isInvitation(entry) || (entry.status === 'DECLINED' && entry.initiatedBy !== 'GUARDIAN')) ?? [], [entries]);

  const requested = searchParams.get('tab') as Tab | null;
  const tab: Tab = requested && ['requests', 'roster', 'invitations'].includes(requested) ? requested : requests.length ? 'requests' : 'roster';
  const inviting = searchParams.get('invite') === '1';

  const setParams = useCallback((changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(changes).forEach(([key, value]) => (value === null ? params.delete(key) : params.set(key, value)));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  const replaceEntry = (updated: RosterEntry) => setEntries((current) => (current ?? []).map((entry) => (entry.id === updated.id ? updated : entry)));

  async function act(entry: RosterEntry, task: () => Promise<RosterEntry>, success: string) {
    if (busyId) return;
    setBusyId(entry.id);
    setNotice(null);
    try {
      replaceEntry(await task());
      setNotice({ tone: 'ok', text: success });
    } catch (cause) {
      setNotice({ tone: 'error', text: cause instanceof Error ? cause.message : 'That did not work. Try again.' });
    } finally {
      setBusyId(null);
    }
  }

  const name = (entry: RosterEntry) => fullName(entry.athlete);
  const accept = (entry: RosterEntry) => act(entry, () => decideJoinRequest(token, org.slug, entry.id, 'accept'), `${name(entry)} is now on the roster.`);
  const decline = (entry: RosterEntry) => act(entry, () => decideJoinRequest(token, org.slug, entry.id, 'decline'), `You declined ${name(entry)}'s request.`);
  const remove = (entry: RosterEntry) => act(entry, () => removeFromRoster(token, org.slug, entry.id),
    entry.status === 'PENDING' ? `The invitation to ${name(entry)} was withdrawn.` : `${name(entry)} was removed from the roster.`);

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'requests', label: 'Join requests', count: requests.length },
    { key: 'roster', label: 'Roster', count: roster.length },
    { key: 'invitations', label: 'Invitations', count: invitations.filter(isInvitation).length },
  ];

  return (
    <>
      <PageHeader
        icon={UsersRound}
        eyebrow={org.name}
        title="Athletes & roster"
        description="Answer families who want to join, keep the roster up to date and invite new athletes."
        actions={keepsRoster && (
          <>
            <ClubSwitcher club={club} />
            <button type="button" onClick={() => setParams({ invite: '1' })} className={buttonClass('primary', 'md')}><UserPlus className="size-4" aria-hidden="true" />Invite an athlete</button>
          </>
        )}
      />

      {!keepsRoster ? (
        <NoticeCard icon={UsersRound} title="Federations do not keep a roster">Athletes join clubs and academies. Your federation page lists the clubs affiliated with you.</NoticeCard>
      ) : failed ? (
        <NoticeCard icon={UsersRound} title="The roster could not be loaded" actions={<button type="button" onClick={() => setReload((count) => count + 1)} className={buttonClass('primary', 'md')}>Try again</button>}>
          Check your connection and try again.
        </NoticeCard>
      ) : (
        <div className="space-y-4">
          <div role="tablist" aria-label="Roster sections" className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1">
            {tabs.map((item) => (
              <button key={item.key} type="button" role="tab" id={`tab-${item.key}`} aria-selected={tab === item.key} aria-controls={`panel-${item.key}`}
                onClick={() => setParams({ tab: item.key })}
                className={cn('inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors',
                  tab === item.key ? 'bg-pitch text-white shadow-sm' : 'text-ink/75 hover:bg-chalk')}>
                {item.label}
                <span className={cn('min-w-6 rounded-full px-1.5 text-xs tabular-nums',
                  tab === item.key ? 'bg-white/20' : item.key === 'requests' && item.count > 0 ? 'bg-sun text-ink' : 'bg-chalk text-mute')}>
                  {entries ? item.count : '…'}
                </span>
              </button>
            ))}
          </div>

          {notice && (
            <div role={notice.tone === 'error' ? 'alert' : 'status'} className={cn('flex items-start justify-between gap-3 rounded-xl p-3 text-sm',
              notice.tone === 'error' ? 'bg-red-50 text-danger' : 'bg-pitch-soft text-pitch-dark')}>
              <span>{notice.text}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="shrink-0 rounded p-0.5 hover:bg-black/5"><X className="size-4" aria-hidden="true" /></button>
            </div>
          )}

          <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {!entries ? (
              <ListSkeleton />
            ) : tab === 'requests' ? (
              <RequestsPanel requests={requests} busyId={busyId} onAccept={accept} onDecline={decline} />
            ) : tab === 'roster' ? (
              <RosterPanel roster={roster} busyId={busyId} onRemove={remove} onInvite={() => setParams({ invite: '1' })} />
            ) : (
              <InvitationsPanel invitations={invitations} busyId={busyId} onWithdraw={remove} onInvite={() => setParams({ invite: '1' })} />
            )}
          </section>
        </div>
      )}

      {inviting && keepsRoster && (
        <InviteDialog
          token={token}
          orgSlug={org.slug}
          canDiscover={org.verified}
          onClose={() => setParams({ invite: null })}
          onInvited={(entry) => {
            setEntries((current) => [entry, ...(current ?? []).filter((item) => item.id !== entry.id)]);
            setNotice({ tone: 'ok', text: `Invitation sent. ${entry.athlete.firstName} joins once their family accepts.` });
            setParams({ invite: null, tab: 'invitations' });
          }}
        />
      )}
    </>
  );
}

function RequestsPanel({ requests, busyId, onAccept, onDecline }: {
  requests: RosterEntry[]; busyId: string | null; onAccept: (entry: RosterEntry) => void; onDecline: (entry: RosterEntry) => void;
}) {
  const [declining, setDeclining] = useState<string | null>(null);

  if (requests.length === 0) {
    return (
      <EmptyPanel icon={Inbox} title="No requests waiting">
        Families ask to join from your club&apos;s public page. New requests appear here and on your dashboard.
      </EmptyPanel>
    );
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {requests.map((entry) => (
        <li key={entry.id} className="card flex flex-col gap-4 p-4">
          <AthleteIdentity entry={entry} meta={`Asked ${relativeTime(entry.invitedAt)}`} />
          {declining === entry.id ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-chalk p-3" role="group" aria-label={`Decline ${fullName(entry.athlete)}?`}>
              <p className="text-sm font-semibold">Decline this request?</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setDeclining(null)} className={buttonClass('ghost', 'sm')}>Keep</button>
                <button type="button" disabled={busyId !== null} onClick={() => { setDeclining(null); onDecline(entry); }} className={buttonClass('danger', 'sm')}>Decline</button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" disabled={busyId !== null} onClick={() => onAccept(entry)} className={buttonClass('primary', 'md', 'flex-1')}>
                {busyId === entry.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}Accept
              </button>
              <button type="button" disabled={busyId !== null} onClick={() => setDeclining(entry.id)} className={buttonClass('outline', 'md', 'flex-1')}>
                <X className="size-4" aria-hidden="true" />Decline
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function RosterPanel({ roster, busyId, onRemove, onInvite }: {
  roster: RosterEntry[]; busyId: string | null; onRemove: (entry: RosterEntry) => void; onInvite: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [sport, setSport] = useState<SportKey | 'ALL'>('ALL');
  const [sort, setSort] = useState<Sort>('name');
  const [removing, setRemoving] = useState<string | null>(null);
  const sports = useMemo(() => [...new Set(roster.flatMap((entry) => entry.athlete.sports))].sort(), [roster]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const share = (entry: RosterEntry) => (entry.athlete.bestRank ? entry.athlete.bestRank.rank / Math.max(1, entry.athlete.bestRank.total) : Infinity);
    return roster
      .filter((entry) => (sport === 'ALL' || entry.athlete.sports.includes(sport)) && (!needle || fullName(entry.athlete).toLowerCase().includes(needle)))
      .sort((a, b) => sort === 'rank' ? share(a) - share(b) || fullName(a.athlete).localeCompare(fullName(b.athlete))
        : sort === 'recent' ? (b.respondedAt ?? b.invitedAt).localeCompare(a.respondedAt ?? a.invitedAt)
          : fullName(a.athlete).localeCompare(fullName(b.athlete)));
  }, [roster, query, sport, sort]);

  if (roster.length === 0) {
    return (
      <EmptyPanel icon={UsersRound} title="Your roster is empty" action={<button type="button" onClick={onInvite} className={buttonClass('primary', 'md')}><UserPlus className="size-4" aria-hidden="true" />Invite an athlete</button>}>
        Accept join requests from families, or invite athletes you find on Vanguard.
      </EmptyPanel>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line/70 p-4 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
          <input type="search" className="field pl-9" placeholder="Search athletes by name" aria-label="Search athletes by name" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2 lg:w-[26rem]">
          <SelectField id={`${id}-sport`} ariaLabel="Filter by sport" value={sport} onValueChange={(value) => setSport(value as SportKey | 'ALL')}
            options={[{ value: 'ALL', label: 'All sports' }, ...sports.map((key) => ({ value: key, label: SPORT_CONFIG[key].label }))]} />
          <SelectField id={`${id}-sort`} ariaLabel="Sort athletes" value={sort} onValueChange={(value) => setSort(value as Sort)}
            options={[{ value: 'name', label: 'Name A–Z' }, { value: 'rank', label: 'Best ranked' }, { value: 'recent', label: 'Recently joined' }]} />
        </div>
      </div>

      <p className="border-b border-line/70 bg-chalk/60 px-4 py-2 text-xs text-mute" aria-live="polite">
        {shown.length === roster.length ? `${roster.length} athletes` : `${shown.length} of ${roster.length} athletes`}
      </p>

      {shown.length === 0 ? (
        <p className="p-8 text-center text-sm text-mute">No athletes match these filters.</p>
      ) : (
        <ul className="divide-y divide-line/70">
          {shown.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1"><AthleteIdentity entry={entry} meta={`Joined ${formatDate(entry.respondedAt ?? entry.invitedAt)}`} /></div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {entry.athlete.bestRank ? <RankPill rank={entry.athlete.bestRank} /> : <span className="text-xs text-mute">Not ranked yet</span>}
                {removing === entry.id ? (
                  <span className="inline-flex items-center gap-2 rounded-xl bg-chalk px-2 py-1" role="group" aria-label={`Remove ${fullName(entry.athlete)}?`}>
                    <span className="text-sm font-semibold">Remove?</span>
                    <button type="button" onClick={() => setRemoving(null)} className={buttonClass('ghost', 'sm')}>Cancel</button>
                    <button type="button" disabled={busyId !== null} onClick={() => { setRemoving(null); onRemove(entry); }} className={buttonClass('danger', 'sm')}>Remove</button>
                  </span>
                ) : (
                  <>
                    <Link href={`/athletes/${entry.athlete.slug}`} className={buttonClass('outline', 'sm')}>Profile</Link>
                    <button type="button" disabled={busyId !== null} onClick={() => setRemoving(entry.id)} className={buttonClass('ghost', 'sm', 'text-mute hover:text-danger')} aria-label={`Remove ${fullName(entry.athlete)} from the roster`}>
                      {busyId === entry.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <UserMinus className="size-4" aria-hidden="true" />}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function InvitationsPanel({ invitations, busyId, onWithdraw, onInvite }: {
  invitations: RosterEntry[]; busyId: string | null; onWithdraw: (entry: RosterEntry) => void; onInvite: () => void;
}) {
  if (invitations.length === 0) {
    return (
      <EmptyPanel icon={MailPlus} title="No invitations sent" action={<button type="button" onClick={onInvite} className={buttonClass('primary', 'md')}><UserPlus className="size-4" aria-hidden="true" />Invite an athlete</button>}>
        Invite an athlete with a link to their Vanguard portfolio. Their family decides whether they join.
      </EmptyPanel>
    );
  }

  return (
    <ul className="card divide-y divide-line/70">
      {invitations.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <AthleteIdentity entry={entry} meta={entry.status === 'DECLINED' ? `Declined ${relativeTime(entry.respondedAt ?? entry.invitedAt)}` : `Invited ${relativeTime(entry.invitedAt)}`} />
          </div>
          {entry.status === 'PENDING' ? (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-chalk px-2.5 py-0.5 text-xs font-semibold text-mute ring-1 ring-line">Waiting for the family</span>
              <button type="button" disabled={busyId !== null} onClick={() => onWithdraw(entry)} className={buttonClass('ghost', 'sm')}>
                {busyId === entry.id && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Withdraw
              </button>
            </div>
          ) : (
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-danger ring-1 ring-red-200">Declined</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function AthleteIdentity({ entry, meta }: { entry: RosterEntry; meta: string }) {
  const { athlete } = entry;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={fullName(athlete)} size="md" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/athletes/${athlete.slug}`} className="truncate font-bold hover:underline">{fullName(athlete)}</Link>
          {athlete.verified && <VerifiedBadge compact />}
        </div>
        <p className="mt-0.5 text-xs text-mute">
          Age {athlete.age}{athlete.sports.length > 0 && ` · ${athlete.sports.map((sport) => SPORT_CONFIG[sport].label).join(', ')}`} · {meta}
        </p>
      </div>
    </div>
  );
}

function EmptyPanel({ icon: Icon, title, children, action }: { icon: typeof Inbox; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-pitch-soft text-pitch-dark"><Icon className="size-7" aria-hidden="true" /></span>
      <h2 className="mt-4 text-lg font-bold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-mute">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="card divide-y divide-line/70" aria-busy="true" aria-label="Loading">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex animate-pulse items-center gap-3 p-4">
          <div className="size-12 rounded-full bg-line/60" />
          <div className="flex-1 space-y-2"><div className="h-4 w-40 rounded bg-line/60" /><div className="h-3 w-56 rounded bg-line/40" /></div>
        </div>
      ))}
    </div>
  );
}

/** Invites an athlete by the link to their portfolio. */
function InviteDialog({ token, orgSlug, canDiscover, onClose, onInvited }: {
  token: string; orgSlug: string; canDiscover: boolean; onClose: () => void; onInvited: (entry: RosterEntry) => void;
}) {
  const id = useId();
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const slug = athleteSlugFromInput(link);
    if (!slug || busy) return;
    setBusy(true);
    setError('');
    try {
      onInvited(await inviteToRoster(token, orgSlug, slug));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be sent.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-ink/60 backdrop-blur-[2px]" onClick={onClose} />
      <form role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} onSubmit={(event) => void submit(event)}
        className="relative w-full max-w-lg rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pitch-soft text-pitch" aria-hidden="true"><UserPlus className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-title`} className="text-xl font-extrabold">Invite an athlete</h2>
            <p className="mt-0.5 text-sm text-mute">Paste the link to their Vanguard portfolio. Their family is asked to accept before they join.</p>
          </div>
          <button type="button" onClick={onClose} className="grid size-10 shrink-0 place-items-center rounded-full text-mute hover:bg-chalk" aria-label="Close"><X className="size-5" aria-hidden="true" /></button>
        </div>
        <label htmlFor={`${id}-link`} className="label mt-5">Portfolio link</label>
        <input id={`${id}-link`} className="field" autoFocus placeholder="https://vanguard.rw/athletes/…" value={link} onChange={(event) => { setLink(event.target.value); setError(''); }} />
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        <p className="mt-3 text-xs text-mute">
          {canDiscover
            ? <>Find athletes in <Link href="/scout" className="font-semibold text-pitch-dark underline-offset-2 hover:underline">Discover athletes</Link>, open their profile and copy the address.</>
            : 'Ask the family for the link to their athlete’s portfolio. Athlete search opens once Vanguard verifies your club.'}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={buttonClass('ghost', 'md')}>Cancel</button>
          <button type="submit" disabled={!athleteSlugFromInput(link) || busy} className={buttonClass('primary', 'md')}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}Send invitation
          </button>
        </div>
      </form>
    </div>
  );
}
