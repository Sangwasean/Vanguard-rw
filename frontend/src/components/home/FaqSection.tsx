'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search, X } from 'lucide-react';
import { FAQ_ENTRIES } from '@/lib/faq';

export function FaqSection() {
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(FAQ_ENTRIES[0]?.id ?? null);

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!normalizedQuery) return FAQ_ENTRIES;
    return FAQ_ENTRIES.filter((entry) => {
      const haystack = [
        entry.category,
        entry.question,
        entry.summary,
        ...entry.details,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery]);

  function toggleItem(id: string) {
    setOpenId((prev) => (prev === id ? null : id));
  }

  return (
    <section id="faq" className="scroll-mt-6 border-t border-line bg-chalk" aria-labelledby="faq-heading">
      <div className="container-page py-12 sm:py-16">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="faq-heading"
                className="font-display text-3xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-4xl"
              >
                Frequently asked questions
              </h2>
              <p className="mt-2 text-sm text-mute">
                Profiles, under-18 safeguarding, ID verification, and event check-ins.
              </p>
            </div>

            <div className="relative w-full shrink-0 sm:w-72">
              <label htmlFor={searchId} className="sr-only">
                Search frequently asked questions
              </label>
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search questions..."
                className="field pl-10 pr-9 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-mute transition-colors hover:text-ink"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-6 rounded-xl border border-line bg-white p-8 text-center">
              <p className="font-display text-lg font-bold text-ink">
                No matching questions
              </p>
              <p className="mt-1 text-sm text-mute">
                Try another keyword or clear your search.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-pitch-dark px-4 text-sm font-bold text-white transition-colors hover:bg-pitch"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="mt-6 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
              {filtered.map((entry) => {
                const isOpen = openId === entry.id;
                const panelId = `faq-panel-${entry.id}`;
                const buttonId = `faq-button-${entry.id}`;

                return (
                  <div key={entry.id}>
                    <h3>
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(entry.id)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-200 hover:bg-chalk/60 sm:px-6"
                      >
                        <span className="font-display text-base font-bold leading-snug text-ink sm:text-[17px]">
                          {entry.question}
                        </span>
                        <ChevronDown
                          size={18}
                          aria-hidden="true"
                          className={`shrink-0 text-pitch transition-transform duration-300 ease-out ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      aria-hidden={!isOpen}
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="px-5 pb-5 pt-0.5 sm:px-6">
                          <p className="text-sm font-semibold leading-relaxed text-ink">
                            {entry.summary}
                          </p>
                          <ul className="mt-2 space-y-1.5 border-l-2 border-pitch/30 pl-3.5 text-sm leading-relaxed text-mute">
                            {entry.details.map((detail) => (
                              <li key={detail}>{detail}</li>
                            ))}
                          </ul>
                          {entry.link && (
                            <Link
                              href={entry.link.href}
                              tabIndex={isOpen ? 0 : -1}
                              className="mt-3 inline-flex items-center text-xs font-bold text-pitch-dark underline underline-offset-4 transition-colors hover:text-pitch"
                            >
                              {entry.link.label} →
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
