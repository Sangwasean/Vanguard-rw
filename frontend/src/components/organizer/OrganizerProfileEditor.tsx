'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2, Eye, UserRound } from 'lucide-react';
import { getOrganizerProfile, saveOrganizerProfile } from '@/lib/api-organizers';
import { AuthApiError } from '@/lib/auth';
import { GEO } from '@/lib/geo';
import { apiRole, useSession } from '@/lib/session';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { NoticeCard } from '@/components/layout/PageHeader';

const BIO_MAX = 600;

/** Lets an event organiser write the organisation, bio, sports and districts on their public profile. */
export function OrganizerProfileEditor() {
  const { apiUser, accessToken, ready } = useSession();
  const [loaded, setLoaded] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [organisation, setOrganisation] = useState('');
  const [bio, setBio] = useState('');
  const [sports, setSports] = useState<SportKey[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!accessToken || !apiUser) return;
    let active = true;
    getOrganizerProfile(String(apiUser.id), accessToken)
      .then(({ profile }) => {
        if (!active) return;
        setOrganisation(profile.organisation);
        setBio(profile.bio);
        setSports(profile.sports);
        setDistricts(profile.districts);
        setLoaded('ready');
      })
      .catch(() => { if (active) setLoaded('failed'); });
    return () => { active = false; };
  }, [accessToken, apiUser]);

  if (!ready) return <p className="text-mute" role="status">Loading your account…</p>;

  if (!apiUser || !accessToken || apiRole(apiUser) !== 'EVENT_ORGANIZER') {
    return (
      <NoticeCard icon={UserRound} title="This page is for event organisers" actions={<Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>}>
        Event organisers use this page to write the profile families see.
      </NoticeCard>
    );
  }

  if (loaded === 'failed') return <NoticeCard icon={UserRound} title="Could not load your profile">Refresh the page to try again.</NoticeCard>;

  if (loaded === 'loading') return <p className="text-mute" role="status">Loading your profile…</p>;

  const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !accessToken) return;
    setBusy(true);
    setMessage(null);
    try {
      await saveOrganizerProfile(accessToken, { organisation: organisation.trim(), bio: bio.trim(), sports, districts });
      setMessage({ tone: 'ok', text: 'Your profile is saved.' });
    } catch (cause) {
      setMessage({ tone: 'error', text: cause instanceof AuthApiError ? cause.message : 'Could not save your profile. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void save(event)} className="panel space-y-6 p-5 sm:p-6">
      <div>
        <label htmlFor="organizer-organisation" className="label">Organisation</label>
        <input
          id="organizer-organisation"
          type="text"
          maxLength={120}
          className="field"
          placeholder="e.g. Lake Kivu Youth Sports Association"
          value={organisation}
          onChange={(event) => setOrganisation(event.target.value)}
        />
      </div>

      <div>
        <label htmlFor="organizer-bio" className="label">About you</label>
        <textarea
          id="organizer-bio"
          className="field min-h-32"
          maxLength={BIO_MAX}
          placeholder="The camps, tryouts and tournaments you run, and who you work with"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
        <p className="mt-1 text-xs text-mute">{bio.length}/{BIO_MAX}. Do not include a phone number or email: families contact you through Vanguard.</p>
      </div>

      <fieldset>
        <legend className="label">Sports you run events for</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {SPORT_KEYS.map((sport) => (
            <button
              key={sport}
              type="button"
              aria-pressed={sports.includes(sport)}
              onClick={() => setSports((list) => toggle(list, sport))}
              className={cn('min-h-10 rounded-full px-3.5 text-sm font-semibold ring-1 ring-inset', sports.includes(sport) ? 'bg-ink text-white ring-ink' : 'bg-white ring-line hover:bg-chalk')}
            >
              {SPORT_CONFIG[sport].label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Districts where you run events</legend>
        <div className="mt-1 space-y-3">
          {GEO.map((province) => (
            <div key={province.name}>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-mute">{province.name}</p>
              <div className="flex flex-wrap gap-2">
                {province.districts.map(({ name }) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={districts.includes(name)}
                    onClick={() => setDistricts((list) => toggle(list, name))}
                    className={cn('min-h-9 rounded-full px-3 text-sm font-medium ring-1 ring-inset', districts.includes(name) ? 'bg-pitch text-white ring-pitch' : 'bg-white ring-line hover:bg-chalk')}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'} className={cn('flex items-center gap-2 rounded-xl p-3 text-sm', message.tone === 'error' ? 'bg-red-50 text-danger' : 'bg-pitch-soft font-medium text-pitch-dark')}>
          {message.tone === 'ok' && <CheckCircle2 className="size-4" aria-hidden="true" />}
          {message.text}
        </p>
      )}

      <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        <Link href={`/organizers/${apiUser.id}`} className={buttonClass('outline', 'md')}>
          <Eye className="size-4" aria-hidden="true" />View my profile
        </Link>
        <button type="submit" disabled={busy} className={buttonClass('primary', 'md')}>{busy ? 'Saving…' : 'Save profile'}</button>
      </div>
    </form>
  );
}
