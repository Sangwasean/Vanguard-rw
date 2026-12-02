import { SPORT_CONFIG } from '@/lib/sports';
import { SIDE_OPTIONS } from '@/lib/sport-fields';
import { emptySportDraft, fid, profileStyle, type SportDraft, type StepProps } from '@/lib/wizard';
import { Field, ariaErr } from './Field';
import { SelectField } from '@/components/ui/SelectField';

export function StepSportDetails({ d, errors, update }: StepProps) {
  return (
    <div className="space-y-5">
      <fieldset className="panel p-4">
        <legend className="px-1 font-display text-xl font-bold">Physical details</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={fid('heightCm')} label="Height in centimetres (optional)" error={errors.heightCm}>
            <input id={fid('heightCm')} className="field" type="number" min={80} max={250} inputMode="numeric" placeholder="e.g. 172" value={d.heightCm} onChange={(event) => update({ heightCm: event.target.value })} {...ariaErr(fid('heightCm'), errors.heightCm)} />
          </Field>
          <Field id={fid('weightKg')} label="Weight in kilograms (optional)" error={errors.weightKg}>
            <input id={fid('weightKg')} className="field" type="number" min={20} max={250} step="0.1" inputMode="decimal" placeholder="e.g. 64" value={d.weightKg} onChange={(event) => update({ weightKg: event.target.value })} {...ariaErr(fid('weightKg'), errors.weightKg)} />
          </Field>
        </div>
      </fieldset>
      {d.sports.map((sport) => {
        const config = SPORT_CONFIG[sport];
        const details = d.details[sport] ?? emptySportDraft();
        const style = profileStyle(sport);
        const change = (patch: Partial<SportDraft>) => update({ details: { ...d.details, [sport]: { ...details, ...patch } } });
        const key = (field: keyof SportDraft) => `${sport}.${field}`;

        return (
          <fieldset key={sport} className="panel p-4">
            <legend className="px-1 font-display text-xl font-bold">{config.label}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {config.positions.length > 0 && (
                <Field id={fid(key('position'))} label="Position" error={errors[key('position')]}>
                  <SelectField id={fid(key('position'))} ariaLabel="Position" placeholder="Select position" value={details.position} onValueChange={(position) => change({ position })} options={config.positions.map(({ code, label }) => ({ value: code, label }))} invalid={!!errors[key('position')]} describedBy={errors[key('position')] ? `${fid(key('position'))}-err` : undefined} />
                </Field>
              )}
              {config.dominantLabel && (
                <Field id={fid(key('dominantSide'))} label={config.dominantLabel} error={errors[key('dominantSide')]}>
                  <SelectField id={fid(key('dominantSide'))} ariaLabel={config.dominantLabel} placeholder="Select" value={details.dominantSide} onValueChange={(dominantSide) => change({ dominantSide: dominantSide as SportDraft['dominantSide'] })} options={SIDE_OPTIONS.filter(({ value }) => sport === 'SOCCER' || value !== 'BOTH').map(({ value, label }) => ({ value, label }))} invalid={!!errors[key('dominantSide')]} describedBy={errors[key('dominantSide')] ? `${fid(key('dominantSide'))}-err` : undefined} />
                </Field>
              )}
              {style && (
                <Field id={fid(key('style'))} label={sport === 'TENNIS' ? 'Backhand (optional)' : style.label} error={errors[key('style')]}>
                  <SelectField id={fid(key('style'))} ariaLabel={sport === 'TENNIS' ? 'Backhand (optional)' : style.label} placeholder="Select" value={details.style} onValueChange={(value) => change({ style: value })} options={(style.options ?? []).map(({ value, label }) => ({ value, label }))} invalid={!!errors[key('style')]} describedBy={errors[key('style')] ? `${fid(key('style'))}-err` : undefined} />
                </Field>
              )}
              <Field id={fid(key('yearsPlaying'))} label="Years playing (optional)" error={errors[key('yearsPlaying')]}>
                <input placeholder="e.g. 4" id={fid(key('yearsPlaying'))} className="field" type="number" min={0} max={20} inputMode="numeric" value={details.yearsPlaying} onChange={(event) => change({ yearsPlaying: event.target.value })} {...ariaErr(fid(key('yearsPlaying')), errors[key('yearsPlaying')])} />
              </Field>
            </div>
          </fieldset>
        );
      })}
      <p className="text-sm text-mute">Coaches and event officials will record performance results separately.</p>
    </div>
  );
}
