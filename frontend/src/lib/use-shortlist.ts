'use client';

import { useEffect, useId, useState } from 'react';
import { API_BASE_URL, request } from './auth';
import type { Athlete } from './types';

type Entry = { athlete: Athlete; note: string };
const url = API_BASE_URL + '/api/v1/me/shortlist';
const changed = 'vanguard:shortlist-changed';

export function useShortlist(token: string | null) {
  const source = useId();
  const [snapshot, setSnapshot] = useState<{ token: string; entries: Entry[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const entries = snapshot?.token === token ? snapshot.entries : [];
  const ready = !!token && snapshot?.token === token;

  useEffect(() => {
    if (!token) return;
    let generation = 0;
    function load(event?: Event) {
      if (!token || (event instanceof CustomEvent && event.detail === source)) return;
      const current = ++generation;
      request<{ data: Entry[] }>(url, undefined, token).then(({ data }) => {
        if (generation !== current) return;
        setSnapshot({ token, entries: data });
        setError('');
      }).catch(() => {
        if (generation === current) setError('Could not load your shortlist. Refresh to retry.');
      });
    }
    load();
    // A save can finish after navigating from a portfolio back to discovery.
    window.addEventListener(changed, load);
    window.addEventListener('pageshow', load);
    return () => {
      generation++;
      window.removeEventListener(changed, load);
      window.removeEventListener('pageshow', load);
    };
  }, [token, source]);

  async function change(athlete: Athlete, note?: string) {
    if (!token || !ready || saving) return;
    const present = entries.some(row => row.athlete.id === athlete.id);
    const method = note !== undefined ? 'PATCH' : present ? 'DELETE' : 'PUT';
    setSaving(true);
    setError('');
    try {
      await request(url + '/' + encodeURIComponent(athlete.id), note === undefined ? undefined : { note }, token, method);
      const next = method === 'PUT' ? [...entries, { athlete, note: '' }]
        : method === 'DELETE' ? entries.filter(row => row.athlete.id !== athlete.id)
        : entries.map(row => row.athlete.id === athlete.id ? { athlete, note: note ?? '' } : row);
      setSnapshot({ token, entries: next });
      window.dispatchEvent(new CustomEvent(changed, { detail: source }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your shortlist. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return { entries, change, error, busy: saving || !ready, saving };
}
