'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import { canViewTalent, useSession } from '@/lib/session';
import { navigationFor } from './navigation';

/**
 * Top-bar search. Enter searches athletes (for approved scouts, coaches and clubs) or events (everyone else);
 * while typing, matching pages are offered as shortcuts.
 */
export function GlobalSearch() {
  const router = useRouter();
  const { apiUser } = useSession();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const listId = useId();
  const wrapper = useRef<HTMLDivElement>(null);

  const searchesAthletes = canViewTalent(apiUser);
  const placeholder = searchesAthletes ? 'Search athletes, events, pages…' : 'Search events and pages…';
  const trimmed = query.trim().toLowerCase();
  const shortcuts = trimmed
    ? navigationFor(apiUser)
        .flatMap((group) => group.items)
        .filter((item) => item.label.toLowerCase().includes(trimmed))
        .slice(0, 5)
    : [];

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
          aria-controls={shortcuts.length ? listId : undefined}
          aria-expanded={open && shortcuts.length > 0}
          className="h-11 w-full rounded-full border border-line bg-white pl-11 pr-4 text-sm shadow-sm placeholder:text-mute focus:border-pitch focus:outline-none focus:ring-2 focus:ring-pitch/20"
        />
      </form>
      {open && trimmed && (
        <div id={listId} className="absolute inset-x-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-lift">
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
