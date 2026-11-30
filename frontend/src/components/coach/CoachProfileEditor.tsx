'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2, Eye, UserRound } from 'lucide-react';
import { getCoachProfile, saveCoachProfile } from '@/lib/api-coaches';
import { AuthApiError } from '@/lib/auth';
import { apiRole, useSession } from '@/lib/session';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { NoticeCard } from '@/components/layout/PageHeader';

const BIO_MAX = 600;

/** Lets a coach write the bio, sports, experience and qualifications on their public profile. */
export function CoachProfileEditor() {
  const { apiUser, accessToken, ready } = useSession();
  const [loaded, setLoaded] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [bio, setBio] = useState('');
  const [sports, setSports] = useState<SportKey[]>([]);
  const [years, setYears] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!accessToken || !apiUser) return;
    let active = true;
    getCoachProfile(accessToken, String(apiUser.id))
      .then((profile) => {
        if (!active) return;
        setBio(profile.bio);
        setSports(profile.sports);
        setYears(profile.yearsExperience === null ? '' : String(profile.yearsExperience));
        setQualifications(profile.qualifications);
        setLoaded('ready');
      })
      .catch(() => { if (active) setLoaded('failed'); });
    return () => { active = false; };
  }, [accessToken, apiUser]);

  if (!ready) return <p className="text-mute" role="status">Loading your account…</p>;

  if (!apiUser || !accessToken || apiRole(apiUser) !== 'COACH') {
    return (
      <NoticeCard icon={UserRound} title="This page is for coaches" actions={<Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>}>
        Coaches use this page to write the profile families and clubs see.
      </NoticeCard>
    );
  }

  if (loaded === 'failed') return <NoticeCard icon={UserRound} title="Could not load your profile">Refresh the page to try again.</NoticeCard>;
  if (loaded === 'loading') return <p className="text-mute" role="status">Loading your profile…</p>;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !accessToken) return;
    setBusy(true);
    setMessage(null);
    try {
      await saveCoachProfile(accessToken, {
        bio: bio.trim(),
        sports,
        yearsExperience: years.trim() === '' ? null : Number(years),
        qualifications: qualifications.trim(),
      });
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
        <label htmlFor="coach-bio" className="label">About you</label>
        <textarea
          id="coach-bio"
          className="field min-h-32"
          maxLength={BIO_MAX}
          placeholder="Your coaching background, the age groups you work with and how you like to coach"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
        <p className="mt-1 text-xs text-mute">{bio.length}/{BIO_MAX}. Do not include a phone number or email: families contact you through Vanguard.</p>
      </div>

      <fieldset>
        <legend className="label">Sports you coach</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {SPORT_KEYS.map((sport) => (
            <button
              key={sport}
              type="button"
              aria-pressed={sports.includes(sport)}
              onClick={() => setSports((list) => (list.includes(sport) ? list.filter((item) => item !== sport) : [...list, sport]))}
              className={cn('min-h-10 rounded-full px-3.5 text-sm font-semibold ring-1 ring-inset', sports.includes(sport) ? 'bg-ink text-white ring-ink' : 'bg-white ring-line hover:bg-chalk')}
            >
              {SPORT_CONFIG[sport].label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
        <div>
          <label htmlFor="coach-years" className="label">Years coaching</label>
          <input id="coach-years" type="number" min={0} max={60} inputMode="numeric" className="field" placeholder="e.g. 5" value={years} onChange={(event) => setYears(event.target.value)} />
        </div>
        <div>
          <label htmlFor="coach-qualifications" className="label">Qualifications</label>
          <input id="coach-qualifications" type="text" maxLength={160} className="field" placeholder="e.g. CAF C licence, FERWAFA youth certificate" value={qualifications} onChange={(event) => setQualifications(event.target.value)} />
        </div>
      </div>

      <p className="text-sm text-mute">The clubs you coach at come from each club’s staff list. Ask a club admin if one is missing.</p>

      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'} className={cn('flex items-center gap-2 rounded-xl p-3 text-sm', message.tone === 'error' ? 'bg-red-50 text-danger' : 'bg-pitch-soft font-medium text-pitch-dark')}>
          {message.tone === 'ok' && <CheckCircle2 className="size-4" aria-hidden="true" />}
          {message.text}
        </p>
      )}

      <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        <Link href={`/coaches/${apiUser.id}`} className={buttonClass('outline', 'md')}>
          <Eye className="size-4" aria-hidden="true" />View my profile
        </Link>
        <button type="submit" disabled={busy} className={buttonClass('primary', 'md')}>{busy ? 'Saving…' : 'Save profile'}</button>
      </div>
    </form>
  );
}
