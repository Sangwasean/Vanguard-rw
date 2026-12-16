'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import type { SelectFieldOption } from './SelectField';

/** Lower-case, accent-free text, so "huye" finds "Huyé" and the search ignores case. */
const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * A select for long lists (clubs, academies, athletes from the API) with a search box. It takes the same props and
 * looks the same as SelectField. The open list is a combobox: type to filter, arrow keys to move, Enter to choose,
 * Escape to close.
 */
export function SearchableSelect<Value extends string = string>({
  id,
  label,
  ariaLabel,
  labelClassName,
  value,
  options,
  onValueChange,
  placeholder = 'Select an option',
  searchPlaceholder = 'Type to search',
  emptyMessage = 'Nothing matches that search.',
  error,
  invalid,
  describedBy,
  disabled = false,
  triggerClassName = '',
}: {
  id: string;
  label?: string;
  ariaLabel?: string;
  labelClassName?: string;
  value: Value | '';
  options: readonly SelectFieldOption<Value>[];
  onValueChange: (value: Value) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  error?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  triggerClassName?: string;
}) {
  const errorId = `${id}-error`;
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = options.find((option) => option.value === value) ?? null;
  const matches = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return words.length === 0 ? options : options.filter((option) => words.every((word) => normalize(option.label).includes(word)));
  }, [options, query]);

  function openList() {
    if (disabled) return;
    const current = options.findIndex((option) => option.value === value);
    setQuery('');
    setActive(Math.max(0, current));
    setOpen(true);
  }

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function choose(option: SelectFieldOption<Value> | undefined) {
    if (!option || option.disabled) return;
    onValueChange(option.value);
    close();
  }

  // Focus the search box when the list opens, and close it on a click outside.
  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  // Keep the highlighted option in view while moving through the list with the keyboard.
  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const last = matches.length - 1;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((index) => Math.min(last, index + 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((index) => Math.max(0, index - 1)); }
    else if (event.key === 'Home') { event.preventDefault(); setActive(0); }
    else if (event.key === 'End') { event.preventDefault(); setActive(Math.max(0, last)); }
    else if (event.key === 'Enter') { event.preventDefault(); choose(matches[active]); }
    else if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if (event.key === 'Tab') close(false);
  }

  const activeOption = matches[active];

  return (
    <div ref={rootRef} className="relative">
      {label && <label id={`${id}-label`} htmlFor={id} className={`label ${labelClassName ?? ''}`}>{label}</label>}
      <button
        ref={triggerRef}
        type="button"
        id={id}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={label ? undefined : ariaLabel}
        aria-labelledby={label ? `${id}-label ${id}` : undefined}
        aria-describedby={error ? errorId : describedBy}
        disabled={disabled}
        data-state={open ? 'open' : 'closed'}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(event) => {
          if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            openList();
          }
        }}
        className={`field group flex items-center justify-between gap-3 text-left outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-lake focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${invalid || error ? 'border-danger' : ''} ${selected ? '' : 'text-mute'} ${triggerClassName}`}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-mute transition-transform group-data-[state=open]:rotate-180" />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-lg border border-line bg-white text-ink shadow-lg">
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search aria-hidden="true" className="size-4 shrink-0 text-mute" />
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-label={`Search ${label ?? ariaLabel ?? 'options'}`}
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeOption ? `${listId}-${active}` : undefined}
              autoComplete="off"
              spellCheck={false}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActive(0); }}
              onKeyDown={onSearchKeyDown}
              className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-mute"
            />
          </div>
          <ul ref={listRef} id={listId} role="listbox" aria-label={label ?? ariaLabel} className="max-h-64 overflow-y-auto p-1">
            {matches.map((option, index) => (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={option.value === value}
                aria-disabled={option.disabled || undefined}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(option)}
                className={`relative flex min-h-10 cursor-pointer select-none items-center rounded-md py-2 pl-9 pr-3 text-sm transition-colors ${index === active ? 'bg-pitch-soft text-pitch-dark' : ''} ${option.disabled ? 'pointer-events-none opacity-50' : ''}`}
              >
                {option.value === value && <Check aria-hidden="true" className="absolute left-3 size-4 text-pitch" />}
                {option.label}
              </li>
            ))}
            {matches.length === 0 && <li role="presentation" className="px-3 py-4 text-center text-sm text-mute">{emptyMessage}</li>}
          </ul>
          <p className="sr-only" aria-live="polite">{matches.length} {matches.length === 1 ? 'result' : 'results'}</p>
        </div>
      )}
      {error && <p id={errorId} role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}
