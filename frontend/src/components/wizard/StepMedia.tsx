'use client';

import { useState } from 'react';
import { Film, Plus, Trash2 } from 'lucide-react';
import { SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { MAX_CLIPS, MAX_CLIP_MB, fid, type StepProps } from '@/lib/wizard';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Field } from './Field';

export function StepMedia({ d, errors, update }: StepProps) {
  const [ms, setMs] = useState({ title: '', sport: (d.primary || '') as SportKey | '', date: '', source: '' });
  const [msError, setMsError] = useState('');

  function addClips(files: FileList | null) {
    if (!files) return;
    const room = MAX_CLIPS - d.clips.length;
    const added = Array.from(files).slice(0, room).map((f, i) => ({
      id: `${Date.now()}-${i}`,
      fileName: f.name,
      sizeMb: Math.round((f.size / 1048576) * 10) / 10,
      title: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
      sport: (d.primary || '') as SportKey | '',
    }));
    update({ clips: [...d.clips, ...added] });
  }

  function addMilestone() {
    if (!ms.title.trim() || !ms.sport || !ms.date) {
      setMsError('Add a title, a sport and a date.');
      return;
    }
    setMsError('');
    update({ milestones: [...d.milestones, { id: `${Date.now()}`, title: ms.title.trim(), sport: ms.sport, date: ms.date, source: ms.source.trim() }] });
    setMs({ ...ms, title: '', date: '', source: '' });
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="clips-h">
        <h2 id="clips-h" className="text-lg font-bold">Highlight videos</h2>
        <p className="mt-1 text-sm text-mute">
          Short clips work best: 30 to 90 seconds, up to {MAX_CLIP_MB} MB each, up to {MAX_CLIPS} clips. This step is optional and you can add videos later.
        </p>

        <input id={fid('clips')} type="file" accept="video/*" multiple className="sr-only" onChange={(e) => { addClips(e.target.files); e.target.value = ''; }} disabled={d.clips.length >= MAX_CLIPS} />
        <label htmlFor={fid('clips')} className={buttonClass('outline', 'md', 'mt-3 cursor-pointer')} aria-disabled={d.clips.length >= MAX_CLIPS}>
          <Film className="h-4 w-4" aria-hidden="true" />
          Add videos
        </label>
        <p className="mt-2 text-xs text-mute">Videos upload when you submit. On slow mobile data, use Wi-Fi if you can.</p>

        {d.clips.length > 0 && (
          <ul className="mt-4 space-y-3">
            {d.clips.map((c, i) => (
              <li key={c.id} className="panel p-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
                  <Field id={fid(`clip-title-${i}`)} label="Title" error={errors[`clip.${i}`]}>
                    <input id={fid(`clip-title-${i}`)} className="field" value={c.title} onChange={(e) => update({ clips: d.clips.map((x) => (x.id === c.id ? { ...x, title: e.target.value } : x)) })} />
                  </Field>
                  <div>
                    <label htmlFor={fid(`clip-sport-${i}`)} className="label">Sport</label>
                    <select id={fid(`clip-sport-${i}`)} className="field" value={c.sport} onChange={(e) => update({ clips: d.clips.map((x) => (x.id === c.id ? { ...x, sport: e.target.value as SportKey } : x)) })}>
                      {d.sports.map((s) => <option key={s} value={s}>{SPORT_CONFIG[s].label}</option>)}
                    </select>
                  </div>
                  <button type="button" onClick={() => update({ clips: d.clips.filter((x) => x.id !== c.id) })} aria-label={`Remove ${c.title || c.fileName}`} className="flex h-11 w-11 items-center justify-center rounded-lg text-danger hover:bg-red-50">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-mute">{c.fileName}, {c.sizeMb} MB</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ms-h">
        <h2 id="ms-h" className="text-lg font-bold">Milestones</h2>
        <p className="mt-1 text-sm text-mute">Selections, awards, personal bests. Academies and federations can confirm them later with a verified tick.</p>

        <div className="panel mt-3 grid gap-3 p-3 sm:grid-cols-2">
          <Field id={fid('ms-title')} label="What happened?" className="sm:col-span-2">
            <input id={fid('ms-title')} className="field" placeholder="Selected for District U-17 squad" value={ms.title} onChange={(e) => setMs({ ...ms, title: e.target.value })} />
          </Field>
          <div>
            <label htmlFor={fid('ms-sport')} className="label">Sport</label>
            <select id={fid('ms-sport')} className="field" value={ms.sport} onChange={(e) => setMs({ ...ms, sport: e.target.value as SportKey })}>
              <option value="">Select</option>
              {d.sports.map((s) => <option key={s} value={s}>{SPORT_CONFIG[s].label}</option>)}
            </select>
          </div>
          <Field id={fid('ms-date')} label="Date">
            <input id={fid('ms-date')} type="date" className="field" max={new Date().toISOString().slice(0, 10)} value={ms.date} onChange={(e) => setMs({ ...ms, date: e.target.value })} />
          </Field>
          <Field id={fid('ms-source')} label="Who can confirm it? (optional)" className="sm:col-span-2">
            <input id={fid('ms-source')} className="field" placeholder="School, club or federation" value={ms.source} onChange={(e) => setMs({ ...ms, source: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <button type="button" onClick={addMilestone} className={buttonClass('primary', 'md')}><Plus className="h-4 w-4" aria-hidden="true" />Add milestone</button>
            {msError && <p role="alert" className="mt-2 text-sm font-medium text-danger">{msError}</p>}
          </div>
        </div>

        {d.milestones.length > 0 && (
          <ul className="mt-3 space-y-2">
            {d.milestones.map((m) => (
              <li key={m.id} className="panel flex items-start justify-between gap-3 p-3">
                <div>
                  <p className="font-semibold">{m.title}</p>
                  <p className="text-xs text-mute">{SPORT_CONFIG[m.sport as SportKey].label}, {formatDate(m.date)}{m.source ? `, confirmed by ${m.source}` : ''}</p>
                </div>
                <button type="button" onClick={() => update({ milestones: d.milestones.filter((x) => x.id !== m.id) })} aria-label={`Remove milestone ${m.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-danger hover:bg-red-50">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
