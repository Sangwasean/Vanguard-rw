'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarCog, CalendarDays, CalendarPlus, CheckCircle2, LocateFixed, MapPin, Users } from 'lucide-react';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { DISTRICT_CENTER, emptyEventForm, eventToForm, toEventPayload, toIso, validateEvent, type EventForm as Form, type FormErrors } from '@/lib/event-form';
import type { EventType, SportKey } from '@/lib/types';
import { fid } from '@/lib/wizard';
import { buttonClass } from '@/lib/ui';
import { formatDate, formatRwf } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { LocationPicker } from '@/components/geo/LocationPicker';
import { Field, ariaErr } from '@/components/wizard/Field';
import { LocationMapPicker } from './LocationMapPicker';
import { DatePicker, localDateString } from '@/components/ui/DatePicker';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { SelectField } from '@/components/ui/SelectField';
import { createEvent, GAME_BOARD_SPORTS, getMatchSetup, updateEvent, type ApiEvent, type MatchSetup } from '@/lib/api-events';
import { getMyOrganizations } from '@/lib/api-orgs';
import { getRegistrarOrganizations } from '@/lib/api-registrars';
import { getOrgs } from '@/lib/orgs';
import type { Org } from '@/lib/orgs';
import { apiRole, useSession } from '@/lib/session';
import { PageHeader } from '@/components/layout/PageHeader';

/** Select value for hosting as the organiser rather than a club (Radix Select items cannot use an empty value). */
const HOST_SELF = 'SELF';

/** Who hosts a match: the registrar's team, the opponent, or a neutral venue or another host. */
type MatchHost = 'HOME' | 'AWAY' | 'OTHER';

function initialMatchHost(event?: ApiEvent): MatchHost {
  if (!event || event.host === event.organization?.name) return 'HOME';
  return event.host === event.opponentOrganization?.name ? 'AWAY' : 'OTHER';
}

/**
 * The form fields that change when a club hosts: its name, and its province, district and sector as the venue's
 * area. A pin dropped for a different area no longer fits, so it is cleared.
 */
function hostedBy(org: Org, current: Form): Partial<Form> {
  const sector = org.sector ?? '';
  const moved = current.district !== org.district || current.sector !== sector;
  return {
    host: org.name,
    province: org.province || current.province,
    district: org.district || current.district,
    sector,
    ...(moved ? { lat: null, lng: null } : {}),
  };
}

/**
 * Creates an event, or edits one when `event` is given. Needs a signed-in host; the page gates who sees it.
 */
export function EventForm({ event }: { event?: ApiEvent }) {
  const { accessToken, apiUser } = useSession();
  const editing = Boolean(event);
  const [f, setF] = useState<Form>(() => (event ? eventToForm(event) : emptyEventForm));
  const [saved, setSaved] = useState<ApiEvent | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [focus, setFocus] = useState<[number, number] | null>(event?.lat !== null && event?.lat !== undefined && event.lng !== null ? [event.lat, event.lng] : null);
  const [geoMsg, setGeoMsg] = useState('');
  const [myOrgs, setMyOrgs] = useState<Org[]>([]);
  const [opponentOrgs, setOpponentOrgs] = useState<Org[]>([]);
  const [matchSetupResult, setMatchSetupResult] = useState<{ key: string; setup: MatchSetup | null } | null>(null);
  const [matchHost, setMatchHost] = useState<MatchHost>(() => initialMatchHost(event));
  const [myOrgsLoaded, setMyOrgsLoaded] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const role = apiRole(apiUser);
  const matchSetupKey = role === 'REGISTRAR' && f.type === 'MATCH' && f.sport && f.organizationSlug && f.opponentOrganizationSlug && f.organizationSlug !== f.opponentOrganizationSlug
    ? `${f.organizationSlug}:${f.opponentOrganizationSlug}:${f.sport}`
    : '';
  const matchSetup = matchSetupResult?.key === matchSetupKey ? matchSetupResult.setup : null;
  const matchSetupLoading = Boolean(matchSetupKey && matchSetupResult?.key !== matchSetupKey);

  useEffect(() => {
    if (!accessToken || (role !== 'ORG_ADMIN' && role !== 'SUPER_ADMIN' && role !== 'REGISTRAR')) return;
    let active = true;
    const managed = role === 'REGISTRAR' ? getRegistrarOrganizations(accessToken) : getMyOrganizations(accessToken);
    managed
      .then((orgs) => {
        if (!active) return;
        setMyOrgs(orgs);
        // Registrars only set up matches, so the form starts as one.
        if (role === 'REGISTRAR' && !editing) setF((current) => (current.type ? current : { ...current, type: 'MATCH' }));
        // A registrar for a single club plays every match as that club, so start the form with it.
        if (role === 'REGISTRAR' && !editing && orgs.length === 1) {
          const [team] = orgs;
          setF((current) => (current.organizationSlug ? current : { ...current, organizationSlug: team.slug, ...hostedBy(team, current) }));
          if (DISTRICT_CENTER[team.district]) setFocus(DISTRICT_CENTER[team.district]);
        }
      })
      .catch(() => { /* hosting as a club is optional; the organiser can still publish */ })
      .finally(() => { if (active) setMyOrgsLoaded(true); });
    if (role === 'REGISTRAR') {
      getOrgs()
        .then((orgs) => { if (active) setOpponentOrgs(orgs); })
        .catch(() => { if (active) setOpponentOrgs([]); });
    }
    return () => { active = false; };
  }, [accessToken, role, editing]);

  useEffect(() => {
    if (!accessToken || role !== 'REGISTRAR' || f.type !== 'MATCH' || !f.sport || !f.organizationSlug || !f.opponentOrganizationSlug || f.organizationSlug === f.opponentOrganizationSlug) {
      return;
    }
    let active = true;
    getMatchSetup(accessToken, [f.organizationSlug, f.opponentOrganizationSlug], f.sport, event?.id)
      .then((setup) => {
        if (!active) return;
        setMatchSetupResult({ key: `${f.organizationSlug}:${f.opponentOrganizationSlug}:${f.sport}`, setup });
        setF((current) => ({
          ...current,
          registrarIds: current.registrarIds.filter((id) => setup.registrars.some((registrar) => registrar.id === id)),
          lineups: current.lineups.filter((lineup) => setup.organizations.some((organization) => organization.slug === lineup.organizationSlug && organization.athletes.some((athlete) => athlete.id === lineup.athleteId))),
        }));
      })
      .catch((cause) => {
        if (!active) return;
        setMatchSetupResult({ key: `${f.organizationSlug}:${f.opponentOrganizationSlug}:${f.sport}`, setup: null });
        setFailure(cause instanceof Error ? cause.message : 'Could not load team rosters and registrars.');
      });
    return () => { active = false; };
  }, [accessToken, role, f.type, f.sport, f.organizationSlug, f.opponentOrganizationSlug, event?.id]);

  const findOrg = (slug: string) => [...myOrgs, ...opponentOrgs].find((org) => org.slug === slug);

  /** Points the map at a hosting club's district, so the registrar only has to pin the exact pitch. */
  function focusOn(org: Org | undefined) {
    if (org && DISTRICT_CENTER[org.district]) setFocus(DISTRICT_CENTER[org.district]);
  }

  function chooseOrganization(choice: string) {
    const org = findOrg(choice);
    const savedOrganization = event?.organization?.slug === choice ? event.organization : null;
    if (f.type === 'MATCH') {
      setF((p) => ({
        ...p, organizationSlug: org?.slug ?? savedOrganization?.slug ?? '', lineups: [], registrarIds: [],
        ...(matchHost === 'HOME' && org ? hostedBy(org, p) : {}),
      }));
      if (matchHost === 'HOME') focusOn(org);
      return;
    }
    setF((p) => ({ ...p, organizationSlug: org?.slug ?? savedOrganization?.slug ?? '', host: org?.name ?? savedOrganization?.name ?? p.host, lineups: [], registrarIds: [] }));
  }

  function chooseOpponent(choice: string) {
    const org = findOrg(choice);
    setF((p) => ({
      ...p, opponentOrganizationSlug: choice, lineups: [], registrarIds: [],
      ...(matchHost === 'AWAY' && org ? hostedBy(org, p) : {}),
    }));
    if (matchHost === 'AWAY') focusOn(org);
  }

  function chooseMatchHost(choice: MatchHost) {
    setMatchHost(choice);
    const org = choice === 'HOME' ? findOrg(f.organizationSlug) : choice === 'AWAY' ? findOrg(f.opponentOrganizationSlug) : undefined;
    if (org) {
      setF((p) => ({ ...p, ...hostedBy(org, p) }));
      focusOn(org);
      return;
    }
    // Another host: keep a name the registrar typed, but not a team name carried over from a team choice.
    const teamNames = [findOrg(f.organizationSlug)?.name, findOrg(f.opponentOrganizationSlug)?.name];
    if (choice === 'OTHER' && teamNames.includes(f.host)) set('host', '');
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const today = localDateString();
  // A registrar's own team is one of the clubs they are appointed to (the API checks this too). A match saved earlier
  // keeps its team listed even if the appointment has since changed.
  const teamChoices = [...myOrgs];
  if (event?.organization && !teamChoices.some((organization) => organization.slug === event.organization?.slug)) {
    teamChoices.push({ slug: event.organization.slug, name: event.organization.name } as Org);
  }
  const homeName = findOrg(f.organizationSlug)?.name ?? (event?.organization?.slug === f.organizationSlug ? event.organization.name : '');
  const awayName = findOrg(f.opponentOrganizationSlug)?.name ?? (event?.opponentOrganization?.slug === f.opponentOrganizationSlug ? event.opponentOrganization.name : '');
  const orgLabel = (org: Org) => (org.type ? `${org.name} (${org.type.toLowerCase()})` : org.name);
  const opponentChoices = [...opponentOrgs];
  if (event?.opponentOrganization && !opponentChoices.some((organization) => organization.slug === event.opponentOrganization?.slug)) {
    opponentChoices.push({ slug: event.opponentOrganization.slug, name: event.opponentOrganization.name } as Org);
  }

  function onStartDate(v: string) {
    // Keep the end date in step for one-day events
    setF((p) => ({ ...p, startDate: v, endDate: !p.endDate || p.endDate < v ? v : p.endDate }));
  }

  function useMyLocation() {
    setGeoMsg('');
    if (!navigator.geolocation) return setGeoMsg('This browser cannot share your location. Tap the map instead.');
    navigator.geolocation.getCurrentPosition(
      (pos) => { set('lat', pos.coords.latitude); set('lng', pos.coords.longitude); setFocus([pos.coords.latitude, pos.coords.longitude]); },
      () => setGeoMsg('Location was blocked. Tap the map to place the pin instead.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const errs = validateEvent(f);
    setErrors(errs);
    if (Object.keys(errs).length) { setTimeout(() => summaryRef.current?.focus(), 0); return; }
    if (!accessToken) { setFailure('Sign in again to save this event.'); return; }
    const payload = toEventPayload(f);
    setFailure('');
    setSubmitting(true);
    try {
      setSaved(event ? await updateEvent(accessToken, event.id, payload) : await createEvent(accessToken, payload));
      window.scrollTo({ top: 0 });
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not save the event. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function jump(ev: React.MouseEvent, key: string) {
    ev.preventDefault();
    const el = document.getElementById(fid(key));
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  }

  if (saved) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="panel p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-pitch" aria-hidden="true" />
            <h1 className="mt-3 text-3xl font-extrabold">{editing ? 'Event updated' : role === 'REGISTRAR' ? 'Match published' : 'Event published'}</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-mute">
            {editing
              ? 'Families who registered see the new details on their passes.'
              : 'Athletes can now find it on the events map and register. You will get a pass list and a check-in screen on the day.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href={`/events/${saved.id}`} className={buttonClass('primary', 'md')}>{saved.type === 'MATCH' ? 'Preview match' : 'View event'}</Link>
            <Link href="/dashboard" className={buttonClass('outline', 'md')}>Back to dashboard</Link>
            {!editing && (
              <button type="button" onClick={() => { setSaved(null); setF(role === 'REGISTRAR' ? { ...emptyEventForm, type: 'MATCH' } : emptyEventForm); setMatchHost('HOME'); setErrors({}); }} className={buttonClass('ghost', 'md')}>Create another event</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const errorEntries = Object.entries(errors);
  const startOk = f.startDate && !Number.isNaN(new Date(toIso(f.startDate, f.startTime)).getTime());

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        icon={editing ? CalendarCog : CalendarPlus}
        title={editing ? 'Edit event' : role === 'REGISTRAR' ? 'Create match event' : 'Create an event'}
        description={editing
          ? `${event?.registered ?? 0} athletes are registered. Capacity cannot go below that.`
          : role === 'REGISTRAR'
            ? 'Choose the sport, two participants, the venue, officials and team lineups for this match.'
            : 'Tryouts, camps, tournaments and workshops. The preview on the right shows how athletes will see it.'}
      />

      <form noValidate onSubmit={(e) => void submit(e)} className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {errorEntries.length > 0 && (
            <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-lg border border-danger/40 bg-red-50 p-3 text-sm outline-none">
              <p className="font-semibold text-danger">Fix {errorEntries.length === 1 ? 'this' : `these ${errorEntries.length} things`} to publish:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {errorEntries.map(([k, msg]) => <li key={k}><a href={`#${fid(k)}`} onClick={(ev) => jump(ev, k)} className="underline">{msg}</a></li>)}
              </ul>
            </div>
          )}

          <fieldset className="panel space-y-4 p-4">
            <legend className="px-1 text-lg font-bold">About the event</legend>
            <Field id={fid('title')} label="Title" error={errors.title}>
              <input id={fid('title')} className="field" maxLength={90} placeholder="Kigali U-17 open tryout" value={f.title} onChange={(e) => set('title', e.target.value)} {...ariaErr(fid('title'), errors.title)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField id={fid('type')} label="Event type" placeholder="Select event type" value={f.type} onValueChange={(v) => set('type', v as EventType)} options={(Object.keys(EVENT_TYPE_LABEL) as EventType[]).filter((key) => role === 'REGISTRAR' ? key === 'MATCH' : key !== 'MATCH').map((k) => ({ value: k, label: EVENT_TYPE_LABEL[k] }))} error={errors.type} />
              <SelectField id={fid('sport')} label={role === 'REGISTRAR' ? 'Sport for this match' : 'Sport'} placeholder={role === 'REGISTRAR' ? 'Choose the match sport' : 'Select sport'} value={f.sport} onValueChange={(v) => set('sport', v as SportKey)} options={(f.type === 'MATCH' ? GAME_BOARD_SPORTS : SPORT_KEYS).map((k) => ({ value: k, label: SPORT_CONFIG[k].label }))} error={errors.sport} />
            </div>
            <Field id={fid('description')} label="Description" error={errors.description} hint={`${f.description.length}/600. What will happen, what to bring, who will be watching.`}>
              <textarea placeholder="What will happen, what to bring, and who will be watching." id={fid('description')} rows={4} className="field py-2" value={f.description} onChange={(e) => set('description', e.target.value)} {...ariaErr(fid('description'), errors.description)} />
            </Field>
            {f.type === 'MATCH' ? (
              <>
                <div>
                  <SearchableSelect id={fid('organizationSlug')} label="Your team" searchPlaceholder="Search your clubs" placeholder={myOrgsLoaded ? 'Choose your club or academy' : 'Loading your clubs…'} value={f.organizationSlug} onValueChange={chooseOrganization} options={teamChoices.map((org) => ({ value: org.slug, label: orgLabel(org) }))} error={errors.organizationSlug} disabled={teamChoices.length === 0} />
                  <p className="mt-1 text-xs text-mute">
                    {myOrgsLoaded && teamChoices.length === 0
                      ? 'You are not a registrar for any club or academy yet. Ask a club admin to appoint you, then come back to set up its matches.'
                      : 'The clubs and academies you are a registrar for. Your team is the home side on the scoreboard.'}
                  </p>
                </div>
                <SearchableSelect id={fid('opponentOrganizationSlug')} label="Opponent" searchPlaceholder="Search clubs and academies" emptyMessage="No club or academy matches that name." placeholder="Choose the club or academy you are playing" value={f.opponentOrganizationSlug} onValueChange={chooseOpponent} options={opponentChoices.filter((org) => org.slug !== f.organizationSlug).map((org) => ({ value: org.slug, label: orgLabel(org) }))} error={errors.opponentOrganizationSlug} />
                <div className="space-y-2">
                  <SelectField<MatchHost>
                    id={fid('matchHost')}
                    label="Hosted by"
                    value={matchHost}
                    onValueChange={chooseMatchHost}
                    options={[
                      { value: 'HOME', label: homeName ? `${homeName} (your team)` : 'Your team' },
                      { value: 'AWAY', label: awayName ? `${awayName} (opponent)` : 'The opponent' },
                      { value: 'OTHER', label: 'A neutral venue or another host' },
                    ]}
                  />
                  {matchHost === 'OTHER' ? (
                    <Field id={fid('host')} label="Host name" error={errors.host} hint="The federation, school, stadium or organiser running the match. Set the venue under Where below.">
                      <input id={fid('host')} className="field" placeholder="e.g. Amahoro Stadium or FERWAFA" value={f.host} onChange={(e) => set('host', e.target.value)} {...ariaErr(fid('host'), errors.host)} />
                    </Field>
                  ) : (
                    <p className="text-xs text-mute">
                      {(matchHost === 'HOME' ? homeName : awayName)
                        ? `Where is filled in from ${matchHost === 'HOME' ? homeName : awayName}'s address. Add the ground's name and pin the exact pitch on the map.`
                        : `Choose ${matchHost === 'HOME' ? 'your team' : 'the opponent'} to fill in where the match is played.`}
                    </p>
                  )}
                  {matchHost !== 'OTHER' && errors.host && <p role="alert" className="text-sm text-danger">{errors.host}</p>}
                </div>
                {f.organizationSlug && f.opponentOrganizationSlug && (
                  <div className="space-y-4 rounded-xl border border-line p-4 sm:col-span-2">
                    <h3 className="font-semibold">Registrars</h3>
                    {matchSetupLoading ? <p className="text-sm text-mute">Loading team registrars…</p> : matchSetup?.registrars.length ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {matchSetup.registrars.map((registrar) => (
                          <label key={registrar.id} className="flex items-center gap-2 rounded-lg bg-pitch-soft p-3 text-sm">
                            <input type="checkbox" checked={f.registrarIds.includes(registrar.id)} onChange={(e) => set('registrarIds', e.target.checked ? [...f.registrarIds, registrar.id] : f.registrarIds.filter((id) => id !== registrar.id))} />
                            {registrar.name}{registrar.id === String(apiUser?.id) ? ' (you)' : ''}
                          </label>
                        ))}
                      </div>
                    ) : <p className="text-sm text-mute">No registrar accounts are available yet. Create a registrar account before assigning match officials.</p>}
                    {errors.registrarIds && <p role="alert" className="text-sm text-danger">{errors.registrarIds}</p>}
                    <h3 className="pt-2 font-semibold">Lineups and jersey numbers</h3>
                    {matchSetupLoading ? <p className="text-sm text-mute">Loading confirmed athlete rosters…</p> : matchSetup?.organizations.map((organization) => (
                      <section key={organization.slug} className="space-y-2">
                        <h4 className="text-sm font-semibold">{organization.name}</h4>
                        {organization.athletes.length === 0 ? <p className="text-sm text-mute">No published athletes playing {SPORT_CONFIG[f.sport as SportKey]?.label} are on this confirmed roster.</p> : organization.athletes.map((athlete) => {
                          const selected = f.lineups.find((lineup) => lineup.athleteId === athlete.id && lineup.organizationSlug === organization.slug);
                          return (
                            <div key={athlete.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-2 text-sm">
                              <label className="flex min-w-0 flex-1 items-center gap-2">
                                <input type="checkbox" checked={Boolean(selected)} onChange={(e) => set('lineups', e.target.checked ? [...f.lineups, { organizationSlug: organization.slug, athleteId: athlete.id, jerseyNumber: '' }] : f.lineups.filter((lineup) => lineup.athleteId !== athlete.id))} />
                                <span>{athlete.firstName} {athlete.lastName}</span>
                              </label>
                              {selected && <label className="flex items-center gap-2">Jersey <input className="field w-20" type="number" min="1" max="99" value={selected.jerseyNumber} onChange={(e) => set('lineups', f.lineups.map((lineup) => lineup.athleteId === athlete.id ? { ...lineup, jerseyNumber: e.target.value } : lineup))} /></label>}
                            </div>
                          );
                        })}
                      </section>
                    ))}
                    <p className="text-xs text-mute">Only published athletes with a confirmed place on the team roster and a profile in this sport can be selected.</p>
                  </div>
                )}
              </>
            ) : myOrgs.length > 0 && (
              <SelectField
                id={fid('organizationSlug')}
                label="Host as"
                value={f.organizationSlug || HOST_SELF}
                onValueChange={chooseOrganization}
                options={[{ value: HOST_SELF, label: 'Myself (organiser)' }, ...myOrgs.map((o) => ({ value: o.slug, label: o.name }))]}
                error={errors.organizationSlug}
              />
            )}
            {f.type !== 'MATCH' && (
              <Field id={fid('host')} label="Hosted by" error={errors.host}>
                <input id={fid('host')} className="field" placeholder="Academy, club or organiser name" value={f.host} onChange={(e) => set('host', e.target.value)} {...ariaErr(fid('host'), errors.host)} />
              </Field>
            )}
          </fieldset>

          <fieldset className="panel space-y-4 p-4">
            <legend className="px-1 text-lg font-bold">When</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={fid('startDate')} label="Starts on" error={errors.startDate}>
                <DatePicker id={fid('startDate')} label="Start date" min={today} value={f.startDate} onChange={onStartDate} {...ariaErr(fid('startDate'), errors.startDate)} />
              </Field>
              <Field id={fid('startTime')} label="Start time">
                <input id={fid('startTime')} type="time" className="field" value={f.startTime} onChange={(e) => set('startTime', e.target.value)} />
              </Field>
              <Field id={fid('endDate')} label="Ends on" error={errors.endDate}>
                <DatePicker id={fid('endDate')} label="End date" min={f.startDate || today} value={f.endDate} onChange={(value) => set('endDate', value)} {...ariaErr(fid('endDate'), errors.endDate)} />
              </Field>
              <Field id={fid('endTime')} label="End time">
                <input id={fid('endTime')} type="time" className="field" value={f.endTime} onChange={(e) => set('endTime', e.target.value)} />
              </Field>
              <Field id={fid('deadline')} label="Registration closes (optional)" error={errors.deadline} className="sm:col-span-2">
                <DatePicker id={fid('deadline')} label="Registration deadline" max={f.startDate || undefined} value={f.deadline} onChange={(value) => set('deadline', value)} {...ariaErr(fid('deadline'), errors.deadline)} />
              </Field>
            </div>
          </fieldset>

          <fieldset className="panel space-y-4 p-4">
            <legend className="px-1 text-lg font-bold">Who can join</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={fid('minAge')} label="Youngest age" error={errors.minAge}>
                <input placeholder="e.g. 13" id={fid('minAge')} type="number" inputMode="numeric" className="field" value={f.minAge} onChange={(e) => set('minAge', e.target.value)} {...ariaErr(fid('minAge'), errors.minAge)} />
              </Field>
              <Field id={fid('maxAge')} label="Oldest age" error={errors.maxAge}>
                <input placeholder="e.g. 17" id={fid('maxAge')} type="number" inputMode="numeric" className="field" value={f.maxAge} onChange={(e) => set('maxAge', e.target.value)} {...ariaErr(fid('maxAge'), errors.maxAge)} />
              </Field>
              <Field id={fid('capacity')} label="Number of spots" error={errors.capacity}>
                <input placeholder="e.g. 40" id={fid('capacity')} type="number" inputMode="numeric" className="field" value={f.capacity} onChange={(e) => set('capacity', e.target.value)} {...ariaErr(fid('capacity'), errors.capacity)} />
              </Field>
              <Field id={fid('feeRwf')} label="Fee (RWF)" error={errors.feeRwf} hint="Enter 0 for a free event. Mobile money payment comes in a later phase.">
                <input placeholder="0 for free" id={fid('feeRwf')} type="number" inputMode="numeric" className="field" value={f.feeRwf} onChange={(e) => set('feeRwf', e.target.value)} {...ariaErr(fid('feeRwf'), errors.feeRwf)} />
              </Field>
              <SelectField id={fid('gender')} label="Open to" placeholder="Everyone" value={f.gender} onValueChange={(v) => set('gender', v as Form['gender'])} options={[{ value: 'FEMALE', label: 'Female athletes only' }, { value: 'MALE', label: 'Male athletes only' }]} />
              <SelectField id={fid('visibility')} label="Visibility" value={f.visibility} onValueChange={(v) => set('visibility', v as Form['visibility'])} options={[{ value: 'PUBLIC', label: 'Public, listed on the map' }, { value: 'INVITE_ONLY', label: 'Invite only, scouts send invites' }]} />
            </div>
          </fieldset>

          <fieldset className="panel space-y-4 p-4">
            <legend className="px-1 text-lg font-bold">Where</legend>
            <LocationPicker
              idPrefix="ev-loc"
              allowAny={false}
              value={{ province: f.province, district: f.district, sector: f.sector }}
              onChange={(v) => { setF((p) => ({ ...p, ...v })); if (v.district && DISTRICT_CENTER[v.district]) setFocus(DISTRICT_CENTER[v.district]); }}
            />
            {(errors.province || errors.district) && <p role="alert" className="text-sm font-medium text-danger">{errors.province ?? errors.district}</p>}
            <Field id={fid('venue')} label="Venue name" error={errors.venue}>
              <input id={fid('venue')} className="field" placeholder="Remera Community Pitch (optional when using map)" value={f.venue} onChange={(e) => set('venue', e.target.value)} {...ariaErr(fid('venue'), errors.venue)} />
            </Field>

            <div>
              <p className="label">Exact location</p>
              <p className="mb-2 text-sm text-mute">Enter a venue name, or select its location on the map. You can also provide both for a precise venue preview.</p>
              <div className="h-72 overflow-hidden rounded-xl border border-line">
                <LocationMapPicker value={f.lat !== null && f.lng !== null ? { lat: f.lat, lng: f.lng } : null} onChange={(lat, lng) => { set('lat', lat); set('lng', lng); }} focus={focus} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <button type="button" onClick={useMyLocation} className={buttonClass('outline', 'sm')}><LocateFixed className="h-4 w-4" aria-hidden="true" />I am at the venue</button>
                {f.lat !== null && f.lng !== null && <span className="text-xs text-mute">Pin at {f.lat.toFixed(5)}, {f.lng.toFixed(5)}</span>}
                {f.lat !== null && f.lng !== null && <button type="button" className="text-sm font-medium text-pitch-dark underline" onClick={() => { set('lat', null); set('lng', null); }}>Clear pin and use venue details</button>}
              </div>
              {geoMsg && <p role="status" className="mt-1 text-sm text-mute">{geoMsg}</p>}
              <div id={fid('pin')} tabIndex={-1} />
              {errors.pin && <p role="alert" className="mt-1 text-sm font-medium text-danger">{errors.pin}</p>}
            </div>
          </fieldset>

          {failure && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{failure}</p>}
          <button type="submit" disabled={submitting} className={buttonClass('primary', 'lg', 'w-full sm:w-auto')}>{submitting ? 'Saving…' : editing ? 'Save changes' : 'Publish event'}</button>
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start" aria-label="Preview">
          <p className="mb-2 text-sm font-semibold text-mute">Preview</p>
          <article className="panel p-4">
            <div className="mb-2 flex flex-wrap gap-2">
              {f.sport ? <Chip tone="green">{SPORT_CONFIG[f.sport].label}</Chip> : <Chip>Sport</Chip>}
              {f.type ? <Chip tone={f.type === 'TOURNAMENT' ? 'sun' : 'neutral'}>{EVENT_TYPE_LABEL[f.type]}</Chip> : <Chip>Event type</Chip>}
            </div>
            <h2 className="text-lg font-bold leading-snug">{f.title.trim() || 'Event title'}</h2>
            <ul className="mt-3 space-y-1.5 text-sm text-mute">
              <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />{startOk ? formatDate(toIso(f.startDate, f.startTime), true) : 'Date and time'}</li>
              <li className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{f.venue.trim() || 'Venue'}{f.district ? `, ${f.district}` : ''}</li>
              <li className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0" aria-hidden="true" />{f.minAge && f.maxAge ? `Ages ${f.minAge} to ${f.maxAge}` : 'Age range'}{f.capacity ? `, ${f.capacity} spots` : ''}</li>
            </ul>
            <p className="mt-3 border-t border-line pt-3 font-display text-lg font-bold">{f.feeRwf !== '' && /^\d+$/.test(f.feeRwf) ? formatRwf(Number(f.feeRwf)) : 'Fee'}</p>
          </article>
        </aside>
      </form>
    </div>
  );
}
