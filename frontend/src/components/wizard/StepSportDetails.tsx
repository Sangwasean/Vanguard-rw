'use client';

import type { SportKey } from '@/lib/types';
import { SPORT_CONFIG } from '@/lib/sports';
import { COLUMN_RANGE, SIDE_OPTIONS, SPORT_FIELDS, SWIM_DISTANCES, SWIM_STROKES } from '@/lib/sport-fields';
import { emptySportDraft, fid, type SportDraft, type StepProps } from '@/lib/wizard';
import { Field, ariaErr } from './Field';

function SportCard({
  sport, s, errors, onChange,
}: {
  sport: SportKey;
  s: SportDraft;
  errors: Record<string, string>;
  onChange: (next: SportDraft) => void;
}) {
  const cfg = SPORT_CONFIG[sport];
  const def = SPORT_FIELDS[sport];
  const k = (name: string) => `${sport}.${name}`;
  const setAttr = (key: string, value: string) => onChange({ ...s, attrs: { ...s.attrs, [key]: value } });
  const setPb = (stroke: string, dist: string, value: string) =>
    onChange({ ...s, pbs: { ...s.pbs, [stroke]: { ...(s.pbs[stroke] ?? {}), [dist]: value } } });

  return (
    <fieldset className="panel p-4">
      <legend className="px-1 font-display text-xl font-bold">{cfg.label}</legend>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        {cfg.positions.length > 0 && (
          <Field id={fid(k('position'))} label="Position" error={errors[k('position')]}>
            <select id={fid(k('position'))} className="field" value={s.position} onChange={(e) => onChange({ ...s, position: e.target.value })} {...ariaErr(fid(k('position')), errors[k('position')])}>
              <option value="">Select</option>
              {cfg.positions.map((p) => <option key={p.code} value={p.code}>{p.label} ({p.code})</option>)}
            </select>
          </Field>
        )}

        {def.columns.includes('dominantSide') && (
          <Field id={fid(k('dominantSide'))} label={cfg.dominantLabel ?? 'Dominant side'} error={errors[k('dominantSide')]}>
            <select id={fid(k('dominantSide'))} className="field" value={s.dominantSide} onChange={(e) => onChange({ ...s, dominantSide: e.target.value as SportDraft['dominantSide'] })} {...ariaErr(fid(k('dominantSide')), errors[k('dominantSide')])}>
              <option value="">Select</option>
              {(sport === 'SOCCER' ? SIDE_OPTIONS : SIDE_OPTIONS.filter((o) => o.value !== 'BOTH')).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        )}

        {(['wingspanCm', 'verticalJumpCm'] as const).filter((c) => def.columns.includes(c)).map((c) => (
          <Field key={c} id={fid(k(c))} label={`${COLUMN_RANGE[c].label} (cm)`} error={errors[k(c)]}>
            <input id={fid(k(c))} type="number" inputMode="numeric" className="field" value={s[c]} onChange={(e) => onChange({ ...s, [c]: e.target.value })} {...ariaErr(fid(k(c)), errors[k(c)])} />
          </Field>
        ))}

        <Field id={fid(k('yearsPlaying'))} label="Years playing" error={errors[k('yearsPlaying')]}>
          <input id={fid(k('yearsPlaying'))} type="number" inputMode="numeric" className="field" value={s.yearsPlaying} onChange={(e) => onChange({ ...s, yearsPlaying: e.target.value })} {...ariaErr(fid(k('yearsPlaying')), errors[k('yearsPlaying')])} />
        </Field>

        {def.fields.map((f) => (
          <Field key={f.key} id={fid(k(f.key))} label={f.unit ? `${f.label} (${f.unit})` : f.label} error={errors[k(f.key)]} hint={f.hint}>
            {f.kind === 'select' ? (
              <select id={fid(k(f.key))} className="field" value={s.attrs[f.key] ?? ''} onChange={(e) => setAttr(f.key, e.target.value)} {...ariaErr(fid(k(f.key)), errors[k(f.key)])}>
                <option value="">Select</option>
                {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input id={fid(k(f.key))} type="number" inputMode="decimal" step={f.step ?? 1} className="field" value={s.attrs[f.key] ?? ''} onChange={(e) => setAttr(f.key, e.target.value)} {...ariaErr(fid(k(f.key)), errors[k(f.key)])} />
            )}
          </Field>
        ))}
      </div>

      {sport === 'SWIMMING' && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">Personal best times</h3>
          <p className="mb-2 text-xs text-mute">Fill in only the ones you have. Use 29.80 for seconds or 1:05.20 for minutes.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="text-mute">
                  <th scope="col" className="py-1 pr-2 font-medium">Stroke</th>
                  {SWIM_DISTANCES.map((x) => <th key={x} scope="col" className="px-1 py-1 font-medium">{x} m</th>)}
                </tr>
              </thead>
              <tbody>
                {SWIM_STROKES.map((stroke) => (
                  <tr key={stroke}>
                    <th scope="row" className="py-1 pr-2 font-medium">{stroke.charAt(0) + stroke.slice(1).toLowerCase()}</th>
                    {SWIM_DISTANCES.map((dist) => {
                      const key = `SWIMMING.pb.${stroke}.${dist}`;
                      return (
                        <td key={dist} className="px-1 py-1">
                          <input
                            id={fid(key)}
                            aria-label={`${stroke.toLowerCase()} ${dist} metres`}
                            className="field px-2"
                            placeholder={dist === '50' ? '29.80' : dist === '100' ? '1:05.20' : '2:22.90'}
                            value={s.pbs[stroke]?.[dist] ?? ''}
                            onChange={(e) => setPb(stroke, dist, e.target.value)}
                            {...ariaErr(fid(key), errors[key])}
                          />
                          {errors[key] && <p id={`${fid(key)}-err`} role="alert" className="mt-0.5 text-xs font-medium text-danger">{errors[key]}</p>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </fieldset>
  );
}

export function StepSportDetails({ d, errors, update }: StepProps) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-mute">Add what you know. Blank fields are simply not shown on the portfolio, so there is no need to guess.</p>
      {d.sports.map((sport) => (
        <SportCard
          key={sport}
          sport={sport}
          s={d.details[sport] ?? emptySportDraft(sport)}
          errors={errors}
          onChange={(next) => update({ details: { ...d.details, [sport]: next } })}
        />
      ))}
    </div>
  );
}
