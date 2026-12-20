'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BellOff, BellRing, Trash2 } from 'lucide-react';
import { activeFilterCount, type Filters } from '@/lib/discover';
import { deleteSavedSearch, fromSearchFilters, listSavedSearches, saveSearch, toSearchFilters, updateSavedSearch, type SavedSearch } from '@/lib/api-saved-searches';
import { AuthApiError } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';

/**
 * Save the current Discover filters, re-run a saved search, and switch its daily alert on or off. Opening
 * /scout?saved=ID (the alert's link) applies that search.
 */
export function SavedSearches({ token, filters, onApply, initialId }: { token: string; filters: Filters; onApply: (filters: Filters) => void; initialId: string | null }) {
  const [searches, setSearches] = useState<SavedSearch[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const applied = useRef(false);
  const apply = useRef(onApply);

  useEffect(() => { apply.current = onApply; }, [onApply]);

  useEffect(() => {
    let active = true;
    listSavedSearches(token)
      .then(data => {
        if (!active) return;
        setSearches(data);
        const initial = initialId ? data.find(search => search.id === initialId) : undefined;
        if (initial && !applied.current) {
          applied.current = true;
          apply.current(fromSearchFilters(initial.filters));
        }
      })
      .catch(() => { if (active) setError('Could not load your saved searches.'); });
    return () => { active = false; };
  }, [token, initialId]);

  async function run(action: () => Promise<(current: SavedSearch[]) => SavedSearch[]>) {
    setError('');
    try {
      const update = await action();
      setSearches(current => update(current ?? []));
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not save. Try again.');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await run(async () => {
      const created = await saveSearch(token, { name: String(form.get('name')).trim(), filters: toSearchFilters(filters), alerts: form.get('alerts') === 'on' });
      return current => [created, ...current];
    });
    setSaving(false);
  }

  const canSave = activeFilterCount(filters) > 0;

  return (
    <div className="panel mb-4 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="saved-search" className="label">Saved searches</label>
          <select
            id="saved-search"
            className="field"
            value=""
            onChange={event => {
              const search = searches?.find(item => item.id === event.target.value);
              if (search) onApply(fromSearchFilters(search.filters));
            }}
          >
            <option value="">{searches?.length ? 'Run a saved search…' : 'No saved searches yet'}</option>
            {searches?.map(search => <option key={search.id} value={search.id}>{search.name} ({search.matches})</option>)}
          </select>
        </div>
        {!saving && (
          <button type="button" disabled={!canSave} onClick={() => setSaving(true)} className={buttonClass('outline', 'md')} title={canSave ? undefined : 'Choose at least one filter first'}>
            Save this search
          </button>
        )}
      </div>

      {saving && (
        <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-3" aria-label="Save this search">
          <div className="min-w-0 flex-1">
            <label htmlFor="saved-search-name" className="label">Name</label>
            <input id="saved-search-name" name="name" className="field" minLength={2} maxLength={80} required placeholder="U17 midfielders in Kigali" />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" name="alerts" defaultChecked className="size-4 accent-pitch" />
            Daily alert for new matches
          </label>
          <button className={buttonClass('primary', 'md')}>Save</button>
          <button type="button" onClick={() => setSaving(false)} className={buttonClass('ghost', 'md')}>Cancel</button>
        </form>
      )}

      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}

      {!!searches?.length && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {searches.map(search => (
            <li key={search.id} className="flex items-center gap-1 rounded-full border border-line bg-white pl-3 text-sm">
              <button type="button" onClick={() => onApply(fromSearchFilters(search.filters))} className="min-h-[36px] font-medium hover:underline">{search.name}</button>
              <span className="text-mute">· {search.matches}</span>
              <button
                type="button"
                aria-label={search.alerts ? `Turn off alerts for ${search.name}` : `Turn on alerts for ${search.name}`}
                onClick={() => void run(async () => { const updated = await updateSavedSearch(token, search.id, { alerts: !search.alerts }); return current => current.map(item => item.id === updated.id ? updated : item); })}
                className="flex size-9 items-center justify-center rounded-full hover:bg-pitch-soft"
              >
                {search.alerts ? <BellRing className="size-4 text-pitch-dark" aria-hidden="true" /> : <BellOff className="size-4 text-mute" aria-hidden="true" />}
              </button>
              <button
                type="button"
                aria-label={`Delete ${search.name}`}
                onClick={() => { if (window.confirm(`Delete "${search.name}"?`)) void run(async () => { await deleteSavedSearch(token, search.id); return current => current.filter(item => item.id !== search.id); }); }}
                className="flex size-9 items-center justify-center rounded-full text-danger hover:bg-danger/10"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
