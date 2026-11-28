'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { fid, type StepProps } from '@/lib/wizard';
import { buttonClass } from '@/lib/ui';
import { DatePicker, localDateString } from '@/components/ui/DatePicker';
import { Field } from './Field';
import { SelectField } from '@/components/ui/SelectField';

export function StepMedia({ d, update }: StepProps) {
  const [entry, setEntry] = useState({ title: '', sport: d.primary, achievedOn: '', source: '' });
  const [error, setError] = useState('');
  const today = localDateString();

  function addMilestone() {
    if (!entry.title.trim() || !entry.sport || !entry.achievedOn || entry.achievedOn > today) {
      setError('Enter a title, a sport and a date up to today.');
      return;
    }

    update({ milestones: [...d.milestones, { ...entry, sport: entry.sport, title: entry.title.trim(), source: entry.source.trim() || undefined }] });
    setEntry({ ...entry, title: '', achievedOn: '', source: '' });
    setError('');
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">Add awards or team selections if you have them.</p>
      {d.milestones.length < 10 && (
        <div className="grid gap-4 rounded-xl border border-line p-4 sm:grid-cols-2">
          <Field id={fid('ms-title')} label="Milestone" className="sm:col-span-2">
            <input id={fid('ms-title')} className="field" maxLength={100} placeholder="Selected for the district U-17 team" value={entry.title} onChange={(event) => setEntry({ ...entry, title: event.target.value })} />
          </Field>
          <SelectField id={fid('ms-sport')} label="Sport" placeholder="Select sport" value={entry.sport} onValueChange={(sport) => setEntry({ ...entry, sport: sport as SportKey })} options={d.sports.map((sport) => ({ value: sport, label: SPORT_CONFIG[sport].label }))} />
          <Field id={fid('ms-date')} label="Date">
            <DatePicker id={fid('ms-date')} label="Milestone date" max={today} value={entry.achievedOn} onChange={(achievedOn) => setEntry({ ...entry, achievedOn })} />
          </Field>
          <Field id={fid('ms-source')} label="Organization (optional)" className="sm:col-span-2">
            <input placeholder="e.g. Gasabo district sports office" id={fid('ms-source')} className="field" maxLength={100} value={entry.source} onChange={(event) => setEntry({ ...entry, source: event.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <button type="button" onClick={addMilestone} className={buttonClass('outline')}><Plus size={16} aria-hidden="true" />Add milestone</button>
            {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
          </div>
        </div>
      )}
      {d.milestones.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line px-3">
          {d.milestones.map((item, index) => (
            <li key={index} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0 break-words">
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-mute">{[SPORT_CONFIG[item.sport].label, item.achievedOn, item.source].filter(Boolean).join(' · ')}</p>
              </div>
              <button type="button" onClick={() => update({ milestones: d.milestones.filter((_, i) => i !== index) })} aria-label={`Remove ${item.title}`} className="grid size-11 shrink-0 place-items-center rounded-lg text-danger hover:bg-red-50"><Trash2 size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
