'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMyAthleteProfiles } from '@/lib/api';
import { registerForEvent, type ApiEvent, type EventPass } from '@/lib/api-events';
import { isEligible, spotsLeft } from '@/lib/events';
import { apiRole, useSession } from '@/lib/session';
import type { AthleteProfile } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';
import { SelectField } from '@/components/ui/SelectField';
import { QrPass } from './QrPass';

const eventDateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Kigali', dateStyle: 'short' });

function ageAtEvent(athlete: AthleteProfile, eventDate: string) {
  if (!athlete.dateOfBirth) return undefined;
  const birthDate = athlete.dateOfBirth;
  return Number(eventDate.slice(0, 4)) - Number(birthDate.slice(0, 4))
    - Number(eventDate.slice(5) < birthDate.slice(5));
}

export function LiveRegisterPanel({ event, onRegistered }: { event: ApiEvent; onRegistered: () => void }) {
  const { apiUser, accessToken, ready } = useSession();
  const role = apiRole(apiUser);
  const selfRegistration = role === 'ATHLETE';
  const [athletes, setAthletes] = useState<AthleteProfile[] | 'failed' | null>(null);
  const [slug, setSlug] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [pass, setPass] = useState<EventPass | null>(null);

  useEffect(() => {
    if (!accessToken || role !== 'GUARDIAN') return;
    let active = true;
    getMyAthleteProfiles(accessToken)
      .then((profiles) => {
        if (!active) return;
        setAthletes(profiles.filter((profile) => profile.published));
      })
      .catch(() => {
        if (active) setAthletes('failed');
      });
    return () => {
      active = false;
    };
  }, [accessToken, role]);

  if (!ready) return null;

  if (event.cancelled) {
    return <p className="panel p-4 text-sm font-medium" role="status">This event has been cancelled.</p>;
  }

  if (!event.acceptingRegistrations) {
    return <p className="panel p-4 text-sm font-medium" role="status">Registration for this event is closed.</p>;
  }

  if (!apiUser || !accessToken) {
    return (
      <div className="panel space-y-3 p-4">
        <h2 className="text-lg font-bold">Register an athlete</h2>
        <p className="text-sm text-mute">Sign in as a parent, guardian or athlete to register and get a pass.</p>
        <Link href="/login" className={buttonClass('primary', 'md', 'w-full')}>Sign in</Link>
      </div>
    );
  }

  if (role !== 'GUARDIAN' && role !== 'ATHLETE') {
    return <p className="panel p-4 text-sm text-mute">Only parent, guardian and athlete accounts can register athletes for events.</p>;
  }

  if (pass) {
    return (
      <div className="space-y-3">
        <p className="rounded-lg bg-pitch-soft p-3 text-sm font-medium text-pitch-dark" role="status">
          {pass.athleteName} is registered. The pass is also saved under <Link href="/me/passes" className="underline">My passes</Link>.
        </p>
        <QrPass pass={{ eventTitle: pass.eventTitle, athleteName: pass.athleteName, startsAt: pass.startsAt, venue: pass.venue, token: pass.token, code: pass.code }} />
      </div>
    );
  }

  if (!selfRegistration && athletes === null) {
    return <p className="panel p-4 text-sm text-mute" role="status">Loading your athletes…</p>;
  }

  if (!selfRegistration && athletes === 'failed') {
    return <p className="panel p-4 text-sm text-danger" role="alert">Could not load your athletes. Refresh the page to try again.</p>;
  }

  if (!selfRegistration && athletes?.length === 0) {
    return (
      <div className="panel space-y-3 p-4">
        <h2 className="text-lg font-bold">Register an athlete</h2>
        <p className="text-sm text-mute">Publish an athlete profile first, then come back to register.</p>
        <Link href="/dashboard?add=athlete" className={buttonClass('primary', 'md', 'w-full')}>Create a profile</Link>
      </div>
    );
  }

  const full = spotsLeft(event) === 0;
  const eventDate = eventDateFormat.format(new Date(event.startsAt));
  const options = Array.isArray(athletes) ? athletes.map((athlete) => {
    const age = ageAtEvent(athlete, eventDate);
    const eligible = age === undefined || isEligible(event, age);
    return {
      value: athlete.slug,
      disabled: !eligible,
      label: `${fullName(athlete)}, age ${age ?? athlete.age}${eligible ? '' : ` (event is for ages ${event.minAge} to ${event.maxAge})`}`,
    };
  }) : [];
  const eligibleOptions = options.filter((option) => !option.disabled);
  const selectedSlug = eligibleOptions.find((option) => option.value === slug)?.value ?? eligibleOptions[0]?.value;
  const canSubmit = !busy && !full && (selfRegistration || Boolean(selectedSlug));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !accessToken) return;
    setBusy(true);
    setFailure('');
    try {
      setPass(await registerForEvent(accessToken, event.id, selfRegistration ? undefined : selectedSlug));
      onRegistered();
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Registration failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel space-y-4 p-4" onSubmit={(e) => void submit(e)}>
      {!selfRegistration && <h2 className="text-lg font-bold">Register an athlete</h2>}
      {!selfRegistration && <SelectField
        id="reg-athlete"
        label="Athlete"
        placeholder="Choose athlete"
        value={selectedSlug ?? ''}
        onValueChange={setSlug}
        options={options}
      />}
      {failure && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{failure}</p>}
      <button type="submit" disabled={!canSubmit} className={buttonClass('primary', 'lg', 'w-full')}>
        {busy ? 'Registering…' : full ? 'Event is full' : event.feeRwf > 0 ? `Register (${new Intl.NumberFormat('en-US').format(event.feeRwf)} RWF at the gate)` : 'Register for free'}
      </button>
      {event.feeRwf > 0 && <p className="text-xs text-mute">Mobile money payment is added in a later phase. For now the organiser confirms payment at check-in.</p>}
    </form>
  );
}
