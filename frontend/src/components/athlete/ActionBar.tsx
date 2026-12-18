'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bookmark, BookmarkCheck, CalendarPlus, MessageSquarePlus, Share2, UserPlus, X } from 'lucide-react';
import { requestContact } from '@/lib/api-messaging';
import { apiRole, canViewTalent, useSession } from '@/lib/session';
import type { Athlete } from '@/lib/types';
import { fullName } from '@/lib/utils';
import { useShortlist } from '@/lib/use-shortlist';
import { buttonClass } from '@/lib/ui';
import { OrganizationAthleteInvite } from './OrganizationAthleteInvite';
import { RecruitActions } from '@/components/scout/RecruitActions';

const MIN_MESSAGE = 10;
const MAX_MESSAGE = 500;

/**
 * Scout, coach and club actions on a portfolio. Contact requests and trial invites go to the athlete's guardian,
 * who must approve them before any conversation opens.
 */
export function ActionBar({ athlete }: { athlete: Athlete }) {
  const { slug, selfManaged } = athlete;
  const name = fullName(athlete);
  const { accessToken, apiUser } = useSession();
  const organizationAdmin = apiRole(apiUser) === 'ORG_ADMIN' && canViewTalent(apiUser);
  const [requested, setRequested] = useState(false);
  const [invited, setInvited] = useState(false);
  const [composer, setComposer] = useState<'contact' | 'trial' | 'event' | 'roster' | null>(null);

  function share() {
    const url = typeof window !== 'undefined' ? window.location.href : `/athletes/${slug}`;
    const text = `Have a look at ${name}'s sports portfolio on Vanguard`;
    if (navigator.share) {
      navigator.share({ title: name, text, url }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    }
  }

  const sent = requested || invited;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:left-[var(--sidebar-w,0px)]">
      {(composer === 'event' || composer === 'roster') && accessToken && organizationAdmin && (
        <OrganizationAthleteInvite key={composer} kind={composer} token={accessToken} slug={slug} onClose={() => setComposer(null)} />
      )}
      {(composer === 'contact' || composer === 'trial') && accessToken && (
        <RequestComposer
          token={accessToken}
          slug={slug}
          name={name}
          selfManaged={selfManaged}
          withTrial={composer === 'trial'}
          onClose={() => setComposer(null)}
          onSent={(withTrial) => {
            setComposer(null);
            setRequested(true);
            if (withTrial) setInvited(true);
          }}
        />
      )}
      <div className="container-page flex flex-wrap items-center gap-2 py-2">
        <ShortlistButton athlete={athlete} />
        <RecruitActions athlete={athlete} />
        <button
          type="button"
          onClick={() => setComposer('contact')}
          disabled={!accessToken || sent}
          aria-expanded={composer === 'contact'}
          className={buttonClass('primary', 'sm', 'flex-1 sm:flex-none')}
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          {requested ? 'Contact request sent' : 'Request contact'}
        </button>
        {organizationAdmin ? (
          <>
            <button type="button" onClick={() => setComposer('event')} aria-expanded={composer === 'event'} className={buttonClass('outline', 'sm')}>
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              Invite to event
            </button>
            <button type="button" onClick={() => setComposer('roster')} aria-expanded={composer === 'roster'} className={buttonClass('outline', 'sm')}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Invite to join
            </button>
          </>
        ) : <button
          type="button"
          onClick={() => setComposer('trial')}
          disabled={!accessToken || sent}
          aria-expanded={composer === 'trial'}
          className={buttonClass('outline', 'sm')}
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{invited ? 'Invite sent' : 'Invite to trial'}</span>
          <span className="sm:hidden">{invited ? 'Sent' : 'Invite'}</span>
        </button>}
        <button type="button" onClick={share} aria-label={`Share ${name}'s portfolio`} className={buttonClass('ghost', 'sm')}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ShortlistButton({ athlete }: { athlete: Athlete }) {
  const { accessToken, apiUser } = useSession();
  const allowed = canViewTalent(apiUser);
  const { entries, busy, saving, change, error } = useShortlist(allowed ? accessToken : null);
  if (!allowed) return null;
  const saved = entries.some(row => row.athlete.id === athlete.id);
  const label = saving ? 'Saving…' : busy && !error ? 'Loading…' : saved ? 'Shortlisted' : 'Shortlist';
  return (
    <>
      <button type="button" disabled={busy} onClick={() => void change(athlete)}
        aria-label={saved ? 'Remove from shortlist' : 'Add to shortlist'} aria-pressed={saved}
        className={buttonClass(saved ? 'sun' : 'outline', 'sm')}>
        {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
        <span className="hidden sm:inline">{label}</span>
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </>
  );
}

function RequestComposer({
  token, slug, name, selfManaged, withTrial, onClose, onSent,
}: {
  token: string;
  slug: string;
  name: string;
  selfManaged?: boolean | null;
  withTrial: boolean;
  onClose: () => void;
  onSent: (withTrial: boolean) => void;
}) {
  const [message, setMessage] = useState('');
  const [includeTrial, setIncludeTrial] = useState(withTrial);
  const [eventTitle, setEventTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [venue, setVenue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const trimmed = message.trim();
  const trialReady = !includeTrial || (eventTitle.trim() && startsAt && venue.trim());
  const canSend = trimmed.length >= MIN_MESSAGE && trimmed.length <= MAX_MESSAGE && trialReady && !busy;
  const recipient = selfManaged ? name : selfManaged === false ? `${name}’s guardian` : 'the profile owner';

  async function submit() {
    if (!canSend) return;
    setBusy(true);
    setError('');
    try {
      await requestContact(token, slug, {
        message: trimmed,
        ...(includeTrial ? { trial: { eventTitle: eventTitle.trim(), startsAt: new Date(startsAt).toISOString(), venue: venue.trim() } } : {}),
      });
      onSent(includeTrial);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the request. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="container-page space-y-3 border-b border-line py-3"
      aria-label={`Contact request about ${name}`}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm">
          Your request goes to {recipient}. You can message them after they approve. <Link href="/inbox" className="font-semibold text-lake underline">Your messages</Link>
        </p>
        <button type="button" onClick={onClose} aria-label="Close request form" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-pitch-soft">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <label className="block text-sm font-medium">
        Message to {recipient}
        <textarea
          className="field mt-1 min-h-[88px]"
          maxLength={MAX_MESSAGE}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Introduce yourself, your club, and why you would like to talk."
        />
        <span className="mt-1 block text-xs text-mute">{trimmed.length}/{MAX_MESSAGE} characters, at least {MIN_MESSAGE}</span>
      </label>
      <label className="flex min-h-[36px] items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-[#1D6B45]" checked={includeTrial} onChange={(e) => setIncludeTrial(e.target.checked)} />
        Include a trial invite
      </label>
      {includeTrial && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="text-xs font-medium">Event
            <input className="field mt-1" maxLength={120} value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="U-17 open tryout" />
          </label>
          <label className="text-xs font-medium">Date and time
            <input className="field mt-1" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </label>
          <label className="text-xs font-medium">Venue
            <input className="field mt-1" maxLength={120} value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Remera Community Pitch" />
          </label>
        </div>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-danger">{error}</p>}
      <div className="flex justify-end">
        <button type="submit" disabled={!canSend} className={buttonClass('primary', 'sm')}>
          {busy ? 'Sending…' : 'Send request'}
        </button>
      </div>
    </form>
  );
}
