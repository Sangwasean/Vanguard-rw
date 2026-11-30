'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Camera, CameraOff, CheckCircle2, Download, QrCode, RefreshCw, Wifi, WifiOff, XCircle } from 'lucide-react';
import type { EventItem } from '@/lib/types';
import { formatTime, resolveScan, type Attendee, type CheckinRecord } from '@/lib/checkin';
import { isEligible } from '@/lib/events';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { StatCard } from '@/components/dashboard/parts';
import { Scanner } from './Scanner';
import { PageHeader } from '@/components/layout/PageHeader';

type Outcome =
  | { tone: 'ok' | 'warn'; title: string; lines: string[] }
  | { tone: 'bad'; title: string; lines: string[] };

const OUTCOME_STYLE = {
  ok: { box: 'border-pitch bg-pitch-soft', Icon: CheckCircle2, color: 'text-pitch-dark' },
  warn: { box: 'border-sun bg-sun-soft', Icon: AlertTriangle, color: 'text-ink' },
  bad: { box: 'border-danger bg-red-50', Icon: XCircle, color: 'text-danger' },
} as const;

/**
 * Server hooks for the gate screen.
 * Check-ins are always saved on the phone first, then sent with `sync` whenever there is a connection.
 */
export interface LiveCheckinHooks {
  /** Sends unsynced check-ins and resolves with the attendee ids the server confirmed. */
  sync: (pending: CheckinRecord[]) => Promise<string[]>;
  undo: (attendeeId: string) => Promise<void>;
  /** Asks the server about a code the phone's list does not know (for example a late registration). */
  lookup: (raw: string) => Promise<{ attendee: Attendee; at: string } | null>;
  /** Check-ins the server already holds, for example from another gate phone. */
  initialRecords: Record<string, CheckinRecord>;
}

/**
 * Check-ins saved on this phone, merged over the server's list. Records saved on this phone win, because they may
 * not have reached the server yet. Only called in the browser: the gate list is fetched client-side before this renders.
 */
function loadSavedRecords(storeKey: string, serverRecords: Record<string, CheckinRecord>): Record<string, CheckinRecord> {
  let saved: Record<string, CheckinRecord> = {};
  try {
    const raw = localStorage.getItem(storeKey);
    if (raw) saved = JSON.parse(raw);
  } catch { /* ignore */ }
  return { ...serverRecords, ...saved };
}

export function CheckinClient({ event, attendees: initialAttendees, live }: { event: EventItem; attendees: Attendee[]; live: LiveCheckinHooks }) {
  const storeKey = `vanguard:checkins:${event.id}`;
  const [attendees, setAttendees] = useState<Attendee[]>(initialAttendees);
  // Load saved check-ins so a phone restart or lost signal never loses them. Load once per event: later changes to
  // the server list must not overwrite check-ins recorded on this phone.
  const [records, setRecords] = useState<Record<string, CheckinRecord>>(() => loadSavedRecords(storeKey, live.initialRecords));
  const [recordsKey, setRecordsKey] = useState(storeKey);
  if (recordsKey !== storeKey) {
    setRecordsKey(storeKey);
    setRecords(loadSavedRecords(storeKey, live.initialRecords));
  }
  const syncing = useRef(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [camera, setCamera] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [manual, setManual] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'arrived' | 'waiting'>('all');

  useEffect(() => {
    try { localStorage.setItem(storeKey, JSON.stringify(records)); } catch { /* ignore */ }
  }, [records, storeKey]);

  const syncNow = useCallback(() => {
    const pending = Object.values(records).filter((r) => !r.synced);
    if (!pending.length || syncing.current || !navigator.onLine) return;
    syncing.current = true;
    live.sync(pending)
      .then((confirmed) => {
        const done = new Set(confirmed);
        setRecords((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, done.has(k) ? { ...v, synced: true } : v])));
      })
      .catch(() => { /* stays unsynced; retried on the next change or reconnect */ })
      .finally(() => { syncing.current = false; });
  }, [live, records]);

  // Send new check-ins as soon as they are saved, when there is signal
  useEffect(() => {
    if (Object.values(records).some((r) => !r.synced)) syncNow();
  }, [live, records, syncNow]);

  useEffect(() => {
    const up = () => { setOnline(true); syncNow(); };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, [syncNow]);

  const warningsFor = useCallback((a: Attendee) => {
    const w: string[] = [];
    if (!a.verified) w.push('ID not verified. Check a document with a photo before letting them in.');
    if (!isEligible(event, a.age)) w.push(`Age ${a.age} is outside this event's range of ${event.minAge} to ${event.maxAge}.`);
    return w;
  }, [event]);

  const checkIn = useCallback((a: Attendee, method: 'scan' | 'manual') => {
    const existing = records[a.id];
    if (existing) {
      setOutcome({ tone: 'warn', title: 'Already checked in', lines: [`${a.name} arrived at ${formatTime(existing.at)}.`] });
      navigator.vibrate?.([100, 60, 100]);
      return;
    }
    setRecords((r) => ({ ...r, [a.id]: { attendeeId: a.id, at: new Date().toISOString(), synced: false, method } }));
    const w = warningsFor(a);
    setOutcome({ tone: w.length ? 'warn' : 'ok', title: `${a.name} checked in`, lines: w.length ? w : ['Pass is valid.'] });
    navigator.vibrate?.(w.length ? [100, 60, 100] : 80);
  }, [records, warningsFor]);

  const handleRaw = useCallback(async (raw: string) => {
    const res = resolveScan(raw, event.id, attendees);
    if (res.kind === 'ok') return checkIn(res.attendee, 'scan');
    if (res.kind !== 'wrong-event' && raw.trim() && navigator.onLine) {
      const found = await live.lookup(raw).catch(() => null);
      if (found) {
        setAttendees((list) => (list.some((x) => x.id === found.attendee.id) ? list : [...list, found.attendee]));
        setRecords((r) => ({ ...r, [found.attendee.id]: r[found.attendee.id] ?? { attendeeId: found.attendee.id, at: found.at, synced: true, method: 'scan' } }));
        const w = warningsFor(found.attendee);
        setOutcome({ tone: w.length ? 'warn' : 'ok', title: `${found.attendee.name} checked in`, lines: w.length ? w : ['Pass is valid.'] });
        navigator.vibrate?.(80);
        return;
      }
    }
    const msg = {
      'wrong-event': { title: 'Pass is for a different event', lines: ['Ask the athlete to open the pass for this event.'] },
      'not-registered': { title: 'Not registered', lines: ['This code is not on the list for this event.'] },
      invalid: { title: 'Code not recognised', lines: ['Scan again, or type the backup code from the pass.'] },
    }[res.kind];
    setOutcome({ tone: 'bad', ...msg });
    navigator.vibrate?.([200]);
  }, [attendees, checkIn, event.id, live, warningsFor]);

  const undo = async (id: string) => {
    if (records[id]?.synced) {
      try {
        await live.undo(id);
      } catch {
        setOutcome({ tone: 'bad', title: 'Could not undo', lines: ['Check the connection and try again.'] });
        return;
      }
    }
    setRecords((r) => { const n = { ...r }; delete n[id]; return n; });
  };

  const arrived = Object.keys(records).length;
  const unsynced = Object.values(records).filter((r) => !r.synced).length;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attendees.filter((a) => {
      if (q && !a.name.toLowerCase().includes(q) && !a.code.toLowerCase().includes(q)) return false;
      if (filter === 'arrived') return !!records[a.id];
      if (filter === 'waiting') return !records[a.id];
      return true;
    });
  }, [attendees, records, query, filter]);

  function exportCsv() {
    const lines = [['Name', 'Age', 'ID verified', 'Checked in', 'Time', 'Method'].join(',')];
    for (const a of attendees) {
      const r = records[a.id];
      lines.push([`"${a.name}"`, a.age, a.verified ? 'Yes' : 'No', r ? 'Yes' : 'No', r ? formatTime(r.at) : '', r?.method ?? ''].join(','));
    }
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${event.id}-attendance.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const style = outcome ? OUTCOME_STYLE[outcome.tone] : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/dashboard" className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-lake hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Dashboard</Link>
        <PageHeader icon={QrCode} eyebrow="Gate check-in" title={event.title} className="mb-0 mt-1" />
        <p className={cn('mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium', online ? 'bg-pitch-soft text-pitch-dark' : 'bg-sun-soft')} role="status">
          {online ? <Wifi className="h-4 w-4" aria-hidden="true" /> : <WifiOff className="h-4 w-4" aria-hidden="true" />}
          {online ? 'Online' : 'Offline. Check-ins are saved on this phone and sync later.'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Arrived" value={`${arrived} / ${attendees.length}`} />
        <StatCard label="Still to come" value={attendees.length - arrived} />
        <StatCard label="Waiting to sync" value={unsynced} tone={unsynced ? 'alert' : 'neutral'} />
      </div>

      <section className="panel space-y-4 p-4" aria-labelledby="scan-h">
        <h2 id="scan-h" className="text-lg font-bold">Scan a pass</h2>
        {camera ? <Scanner onScan={(raw) => void handleRaw(raw)} paused={false} /> : <p className="text-sm text-mute">The camera is off. Turn it on when the first athlete arrives.</p>}
        <button type="button" onClick={() => setCamera((c) => !c)} className={buttonClass(camera ? 'outline' : 'primary', 'md')}>
          {camera ? <><CameraOff className="h-4 w-4" aria-hidden="true" />Stop camera</> : <><Camera className="h-4 w-4" aria-hidden="true" />Start camera</>}
        </button>

        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void handleRaw(manual); setManual(''); }}>
          <div className="flex-1">
            <label htmlFor="manual" className="label">Backup code (no camera or damaged phone)</label>
            <input id="manual" className="field uppercase" maxLength={40} autoComplete="off" placeholder="6-character code" value={manual} onChange={(e) => setManual(e.target.value)} />
          </div>
          <button type="submit" className={buttonClass('primary', 'md', 'self-end')}>Check in</button>
        </form>

        {outcome && style && (
          <div role="status" aria-live="assertive" className={cn('flex gap-3 rounded-xl border-2 p-4', style.box)}>
            <style.Icon className={cn('mt-0.5 h-6 w-6 shrink-0', style.color)} aria-hidden="true" />
            <div>
              <p className={cn('text-lg font-bold', style.color)}>{outcome.title}</p>
              {outcome.lines.map((l) => <p key={l} className="text-sm">{l}</p>)}
            </div>
          </div>
        )}
      </section>

      <section className="panel p-4" aria-labelledby="list-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="list-h" className="text-lg font-bold">Attendee list</h2>
          <div className="flex gap-2">
            <button type="button" onClick={syncNow} disabled={!online || unsynced === 0} className={buttonClass('outline', 'sm')}><RefreshCw className="h-4 w-4" aria-hidden="true" />Sync now</button>
            <button type="button" onClick={exportCsv} className={buttonClass('outline', 'sm')}><Download className="h-4 w-4" aria-hidden="true" />Export CSV</button>
          </div>
        </div>

        <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="q" className="sr-only">Search attendees</label>
            <input id="q" type="search" className="field" placeholder="Search by name or code" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex gap-1" role="group" aria-label="Show">
            {(['all', 'waiting', 'arrived'] as const).map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn('min-h-[44px] rounded-lg px-3 text-sm font-semibold ring-1', filter === f ? 'bg-ink text-white ring-ink' : 'bg-white ring-line')}>
                {f === 'all' ? 'All' : f === 'waiting' ? 'Not yet' : 'Arrived'}
              </button>
            ))}
          </div>
        </div>

        <ul className="divide-y divide-line">
          {rows.length === 0 && <li className="py-4 text-sm text-mute">No one matches.</li>}
          {rows.map((a) => {
            const r = records[a.id];
            const w = warningsFor(a);
            return (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{a.name} <span className="font-normal text-mute">age {a.age}</span></p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {a.verified ? <Chip tone="sun">ID verified</Chip> : <Chip>ID not verified</Chip>}
                    {!isEligible(event, a.age) && <Chip tone="neutral">Outside age range</Chip>}
                    <Chip>Code {a.code}</Chip>
                    {r && <Chip tone="green">Arrived {formatTime(r.at)}{r.synced ? '' : ', not synced'}</Chip>}
                  </div>
                  {w.length > 0 && !r && <p className="mt-1 text-xs text-mute">{w[0]}</p>}
                </div>
                {r ? (
                  <button type="button" onClick={() => void undo(a.id)} className={buttonClass('ghost', 'sm')}>Undo</button>
                ) : (
                  <button type="button" onClick={() => checkIn(a, 'manual')} className={buttonClass('primary', 'sm')}>Check in</button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}