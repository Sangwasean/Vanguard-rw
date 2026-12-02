'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Building2, CheckCircle2, Eye, UserRound } from 'lucide-react';
import { COACH_TYPE_OPTIONS, getCoachProfile, saveCoachProfile, type CoachType } from '@/lib/api-coaches';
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
  const [coachingTypes, setCoachingTypes] = useState<Partial<Record<SportKey, CoachType[]>>>({});
  const [years, setYears] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [clubs, setClubs] = useState<Awaited<ReturnType<typeof getCoachProfile>>['clubs']>([]);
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
        setCoachingTypes(Object.fromEntries(profile.coachingTypes.map((entry) => [entry.sport, entry.types])));
        setYears(profile.yearsExperience === null ? '' : String(profile.yearsExperience));
        setQualifications(profile.qualifications);
        setClubs(profile.clubs);
        setLoaded('ready');
      })
      .catch(() => { if (active) setLoaded('failed'); });
    return () => { active = false; };
  }, [accessToken, apiUser]);

  if (!ready) return <p className="text-mute" role="status">Loading your account…</p>;

  if (!apiUser || !accessToken || apiRole(apiUser) !== 'COACH') {
    return (
      <NoticeCard icon={UserRound} title="This page is for coaches" actions={<Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>}>
        Coaches use this page to write the profile athletes, guardians and clubs see.
      </NoticeCard>
    );
  }

  if (loaded === 'failed') return <NoticeCard icon={UserRound} title="Could not load your profile">Refresh the page to try again.</NoticeCard>;
  if (loaded === 'loading') return <p className="text-mute" role="status">Loading your profile…</p>;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !accessToken) return;
    if (!sports.length || sports.some((sport) => !coachingTypes[sport]?.length)) {
      setMessage({ tone: 'error', text: 'Choose at least one sport and one coaching role for each sport.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await saveCoachProfile(accessToken, {
        bio: bio.trim(),
        sports,
        coachingTypes: sports.map((sport) => ({ sport, types: coachingTypes[sport] ?? [] })),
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
      <div className="grid gap-3 rounded-xl bg-chalk p-4 text-sm sm:grid-cols-2">
        <p><span className="text-mute">First name:</span> <strong>{apiUser.first_name || 'Not set'}</strong></p>
        <p><span className="text-mute">Last name:</span> <strong>{apiUser.last_name || 'Not set'}</strong></p>
        <p><span className="text-mute">Email:</span> <strong>{apiUser.email}</strong></p>
        <p><span className="text-mute">Phone:</span> <strong>{apiUser.phone || 'Not set'}</strong></p>
      </div>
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
        <p className="mt-1 text-xs text-mute">{bio.length}/{BIO_MAX}. Keep your phone and email private and use Vanguard for contact.</p>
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

      {sports.map((sport) => (
        <fieldset key={sport} className="rounded-xl border border-line p-4">
          <legend className="px-1 font-semibold">{SPORT_CONFIG[sport].label} coaching roles</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {COACH_TYPE_OPTIONS[sport].map(({ value, label }) => {
              const selected = coachingTypes[sport]?.includes(value) ?? false;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCoachingTypes((current) => ({
                    ...current,
                    [sport]: selected
                      ? (current[sport] ?? []).filter((item) => item !== value)
                      : [...(current[sport] ?? []), value],
                  }))}
                  className={cn('min-h-10 rounded-full px-3.5 text-sm font-semibold ring-1 ring-inset', selected ? 'bg-ink text-white ring-ink' : 'bg-white ring-line hover:bg-chalk')}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      <section className="rounded-xl border border-line p-4" aria-labelledby="coach-organisations-h">
        <h2 id="coach-organisations-h" className="flex items-center gap-2 font-semibold"><Building2 className="size-4 text-pitch" aria-hidden="true" />Organisations, clubs and academies</h2>
        {clubs.length ? (
          <ul className="mt-2 space-y-1 text-sm">
            {clubs.map((club) => <li key={club.slug}><Link href={`/orgs/${club.slug}`} className="font-medium text-pitch-dark hover:underline">{club.name}</Link>{club.title ? ` · ${club.title}` : ''}</li>)}
          </ul>
        ) : <p className="mt-2 text-sm text-mute">A club or organisation administrator adds you to staff after your profile is created. <Link href="/orgs" className="font-semibold text-pitch-dark underline">Browse organisations</Link></p>}
      </section>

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
