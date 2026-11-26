'use client';

import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useId, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react';
import { SelectField } from './SelectField';

const months = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2020, month, 1)),
);
const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function localDateString(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

export function DatePicker({ value, onChange, min, max, label, ...input }: Omit<ComponentProps<'input'>, 'type' | 'onChange' | 'value' | 'min' | 'max'> & {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  label: string;
}) {
  const heading = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState('2000-01-01');
  const [year, month, day] = active.split('-').map(Number);
  const allowed = (date: string) => (!min || date >= min) && (!max || date <= max);
  const firstYear = Number(min?.slice(0, 4) ?? year - 80);
  const lastYear = Number(max?.slice(0, 4) ?? Math.max(new Date().getFullYear() + 10, year));
  const start = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const days = new Date(year, month, 0).getDate();

  function clamp(date: string) {
    if (min && date < min) return min;
    if (max && date > max) return max;
    return date;
  }

  function selectMonth(y: number, m: number) {
    const date = new Date(y, m - 1, 1);
    setActive(clamp(localDateString(new Date(date.getFullYear(), date.getMonth(), Math.min(day, new Date(y, m, 0).getDate())))));
  }

  function moveDay(event: KeyboardEvent<HTMLButtonElement>) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!offset) return;
    event.preventDefault();
    const next = localDateString(new Date(year, month - 1, day + offset));
    if (!allowed(next)) return;
    setActive(next);
    requestAnimationFrame(() => dialog.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus());
  }

  return (
    <>
      <div className="flex min-w-0 gap-2">
        <input {...input} type="date" value={value} min={min} max={max} onChange={(event) => onChange(event.target.value)} className="field min-w-0 flex-1" />
        <button ref={trigger} type="button" aria-haspopup="dialog" aria-label={`Open calendar for ${label.toLowerCase()}`} onClick={() => {
          setActive(clamp(value || localDateString()));
          dialog.current?.showModal();
        }} className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-pitch-dark hover:bg-pitch-soft">
          <CalendarDays size={18} aria-hidden="true" />
        </button>
      </div>
      <dialog ref={dialog} aria-labelledby={heading} onClose={() => trigger.current?.focus()} className="w-11/12 max-w-sm rounded-2xl border border-line bg-white p-4 text-ink shadow-xl backdrop:bg-ink/60">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id={heading} className="text-xl font-bold">{label}</h2>
          <button type="button" aria-label="Close calendar" onClick={() => dialog.current?.close()} className="grid size-11 place-items-center rounded-lg hover:bg-chalk"><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-1.5">
          <button type="button" aria-label="Previous month" disabled={Boolean(min && active.slice(0, 7) <= min.slice(0, 7))} onClick={() => selectMonth(year, month - 1)} className="grid size-11 place-items-center rounded-lg hover:bg-chalk disabled:opacity-35"><ChevronLeft size={18} aria-hidden="true" /></button>
          <SelectField id={`${heading}-month`} ariaLabel="Month" triggerClassName="!w-auto min-w-0 flex-1 px-1.5" value={String(month)} onValueChange={(value) => selectMonth(year, Number(value))} options={months.map((name, i) => {
            const prefix = `${year}-${String(i + 1).padStart(2, '0')}`;
            return { value: String(i + 1), label: name, disabled: Boolean((min && prefix < min.slice(0, 7)) || (max && prefix > max.slice(0, 7))) };
          })} />
          <SelectField id={`${heading}-year`} ariaLabel="Year" triggerClassName="!w-auto min-w-0 flex-1 px-1.5" value={String(year)} onValueChange={(value) => selectMonth(Number(value), month)} options={Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i).map((y) => ({ value: String(y), label: String(y) }))} />
          <button type="button" aria-label="Next month" disabled={Boolean(max && active.slice(0, 7) >= max.slice(0, 7))} onClick={() => selectMonth(year, month + 1)} className="grid size-11 place-items-center rounded-lg hover:bg-chalk disabled:opacity-35"><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="mt-3 grid grid-cols-7 text-center">
          {week.map((name) => <abbr key={name} title={name} className="py-2 text-xs font-semibold text-mute no-underline">{name.slice(0, 2)}</abbr>)}
          {Array.from({ length: start }, (_, i) => <span key={`blank-${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = localDateString(new Date(year, month - 1, i + 1));
            return (
              <button key={date} type="button" data-date={date} tabIndex={active === date ? 0 : -1} disabled={!allowed(date)} onKeyDown={moveDay}
                aria-label={`${months[month - 1]} ${i + 1}, ${year}`} aria-pressed={date === value}
                onClick={() => { onChange(date); dialog.current?.close(); }}
                className={`min-h-11 min-w-0 rounded-lg text-sm font-semibold disabled:opacity-35 ${date === value ? 'bg-pitch text-white' : 'hover:bg-pitch-soft'}`}>
                {i + 1}
              </button>
            );
          })}
        </div>
      </dialog>
    </>
  );
}
