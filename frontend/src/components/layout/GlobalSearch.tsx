'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Binoculars, Building2, CalendarDays, ClipboardPen, Search, type LucideIcon } from 'lucide-react';
import { searchHitHref, searchPeople, type PeopleSearchResults, type SearchHit, type SearchHitKind } from '@/lib/api-search';
import { canSearchAthletes, useSession } from '@/lib/session';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { navigationFor } from './navigation';

/** Wait this long after the last key press before asking the API. */
const SEARCH_DELAY_MS = 250;
const MIN_QUERY_LENGTH = 2;

const HIT_ICON: Record<SearchHitKind, LucideIcon> = {
  coach: ClipboardPen,
  scout: Binoculars,
  organizer: CalendarDays,
  club: Building2,
};

/**
 * Top-bar search. While typing it lists matching coaches, scouts, event organisers and clubs, plus page shortcuts.
 * Enter searches athletes (for approved scouts, coaches and clubs) or events (everyone else).
 */
export function GlobalSearch() {
  const router = useRouter();
  const { apiUser, accessToken } = useSession();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<{ term: string; data: PeopleSearchResults | null } | null>(null);
  const listId = useId();
  const wrapper = useRef<HTMLDivElement>(null);

  const searchesAthletes = canSearchAthletes(apiUser);
  const placeholder = searchesAthletes ? 'Search athletes, people, clubs, pages…' : 'Search people, clubs, events, pages…';
  const trimmed = query.trim().toLowerCase();
  const searchesPeople = Boolean(accessToken) && trimmed.length >= MIN_QUERY_LENGTH;
  const shortcuts = trimmed
    ? navigationFor(apiUser)
        .flatMap((group) => group.items)
        .filter((item) => item.label.toLowerCase().includes(trimmed))
        .slice(0, 5)
    : [];

  useEffect(() => {
    if (!accessToken || trimmed.length < MIN_QUERY_LENGTH) return;
    let active = true;
    const timer = window.setTimeout(() => {
      searchPeople(accessToken, trimmed)
        .then((data) => { if (active) setResults({ term: trimmed, data }); })
        .catch(() => { if (active) setResults({ term: trimmed, data: null }); });
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [accessToken, trimmed]);

  const current = searchesPeople && results?.term === trimmed ? results : null;
  const people = current?.data?.people ?? [];
  const clubs = current?.data?.clubs ?? [];
  const searching = searchesPeople && !current;

  function submit(event: FormEvent) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    setOpen(false);
    router.push(`${searchesAthletes ? '/scout' : '/events'}?q=${encodeURIComponent(term)}`);
  }

  return (
    <div
      ref={wrapper}
      className="relative"
      onBlur={(event) => {
        if (!wrapper.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <form role="search" onSubmit={submit}>
        <label htmlFor={`${listId}-input`} className="sr-only">Search Vanguard</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-mute" aria-hidden="true" />
        <input
          id={`${listId}-input`}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
          aria-controls={open && trimmed ? listId : undefined}
          className="h-11 w-full rounded-full border border-line bg-white pl-11 pr-4 text-sm shadow-sm placeholder:text-mute focus:border-pitch focus:outline-none focus:ring-2 focus:ring-pitch/20"
        />
      </form>
      {open && trimmed && (
        <div id={listId} className="absolute inset-x-0 top-[calc(100%+6px)] z-40 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-lift">
          <button
            type="button"
            onClick={submit}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-chalk"
          >
            <Search className="size-4 text-pitch" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              Search {searchesAthletes ? 'athletes' : 'events'} for <strong>“{query.trim()}”</strong>
            </span>
            <ArrowRight className="size-4 text-mute" aria-hidden="true" />
          </button>
          <HitGroup title="People" hits={people} onPick={() => setOpen(false)} />
          <HitGroup title="Clubs and academies" hits={clubs} onPick={() => setOpen(false)} />
          {searching && <p className="px-3 py-2 text-xs text-mute" role="status">Searching people and clubs…</p>}
          {current?.data === null && <p className="px-3 py-2 text-xs text-mute" role="status">Could not search people right now.</p>}
          {shortcuts.length > 0 && (
            <>
              <p className="eyebrow px-3 pb-1 pt-2 text-[10px] text-mute">Go to</p>
              <ul>
                {shortcuts.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link href={href} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm hover:bg-chalk">
                      <Icon className="size-4 text-mute" aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function HitGroup({ title, hits, onPick }: { title: string; hits: SearchHit[]; onPick: () => void }) {
  if (hits.length === 0) return null;

  return (
    <>
      <p className="eyebrow px-3 pb-1 pt-2 text-[10px] text-mute">{title}</p>
      <ul>
        {hits.map((hit) => {
          const Icon = HIT_ICON[hit.kind];
          return (
            <li key={`${hit.kind}-${hit.id}`}>
              <Link href={searchHitHref(hit)} onClick={onPick} className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 text-sm hover:bg-chalk">
                {hit.avatarUrl ? (
                  <Avatar name={hit.name} src={hit.avatarUrl} size="xs" />
                ) : (
                  <span className="flex size-7 shrink-0 items-center justify-center" aria-hidden="true"><Icon className="size-4 text-mute" /></span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <span className="truncate">{hit.name}</span>
                    {hit.verified && <VerifiedBadge compact />}
                  </span>
                  <span className="block truncate text-xs text-mute">{hit.subtitle}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
