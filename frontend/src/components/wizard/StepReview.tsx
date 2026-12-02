import { Pencil } from 'lucide-react';
import { SPORT_CONFIG } from '@/lib/sports';
import { ageFromDob, FAMILY_STEP_KEYS, type Draft, type StepKey } from '@/lib/wizard';

function Section({
  title,
  step,
  go,
  children,
}: {
  title: string;
  step: number;
  go: (index: number) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button
          type="button"
          onClick={() => go(step)}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-pitch-dark hover:underline"
        >
          <Pencil size={14} aria-hidden="true" />
          Edit<span className="sr-only"> {title.toLowerCase()}</span>
        </button>
      </div>
      {children}
    </section>
  );
}

export function StepReview({
  d,
  go,
  stepOffset = 0,
  steps = FAMILY_STEP_KEYS,
  editing = false,
}: {
  d: Draft;
  go: (index: number) => void;
  stepOffset?: number;
  /** The steps this form shows; sections for steps that are not shown are left out. */
  steps?: readonly StepKey[];
  /** True when editing a profile that is already published. */
  editing?: boolean;
}) {
  const age = ageFromDob(d.dob);
  const indexOf = (key: StepKey) => steps.indexOf(key) + stepOffset;
  const has = (key: StepKey) => steps.includes(key);
  const locationText = [d.village, d.cell, d.sector, d.district, d.province]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-4">
      <Section title="Athlete details" step={indexOf('basics')} go={go}>
        <p className="break-words font-semibold">
          {d.firstName} {d.lastName}
        </p>
        <p className="text-sm text-mute">
          {[
            age !== null && `Age ${age}`,
            d.gender === 'FEMALE' ? 'Girls / women' : 'Boys / men',
            locationText,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </Section>

      <Section title="Sports" step={indexOf(has('details') ? 'details' : 'sports')} go={go}>
        <ul className="space-y-1 text-sm">
          {d.sports.map((sport) => {
            const config = SPORT_CONFIG[sport];
            const detail = d.details[sport];
            const position = config.positions.find(({ code }) => code === detail?.position)?.label;
            return (
              <li key={sport}>
                {[config.label, position, detail?.yearsPlaying ? `${detail.yearsPlaying} years` : null, sport === d.primary ? 'Main sport' : null]
                  .filter(Boolean)
                  .join(' · ')}
              </li>
            );
          })}
        </ul>
      </Section>

      {has('milestones') && (
        <Section title="Milestones" step={indexOf('milestones')} go={go}>
          <p className="text-sm text-mute">
            {d.milestones.length ? `${d.milestones.length} added` : 'None added'}
          </p>
        </Section>
      )}

      <Section title="Consent" step={indexOf('consent')} go={go}>
        <p className="text-sm text-mute">
          {d.consent ? 'Confirmed' : 'Confirmation needed'}
          {age !== null && age < 18 && d.guardianRelationship
            ? ` · ${d.guardianRelationship === 'parent' ? 'Parent' : 'Legal guardian'}`
            : ''}
        </p>
      </Section>

      {has('details') ? (
        <p className="text-sm text-mute">
          {[d.heightCm ? `${d.heightCm} cm` : null, d.weightKg ? `${d.weightKg} kg` : null].filter(Boolean).join(' · ') || 'Height and weight not provided.'}
          {' '}{editing ? 'Changes publish when you save.' : 'Your profile will be published when you finish.'}
        </p>
      ) : (
        <p className="text-sm text-mute">
          {editing
            ? 'Your changes appear on the published profile as soon as you save, and every change is kept in the profile’s history.'
            : 'Your athlete profile will be published when you finish. You can update it later.'}
        </p>
      )}
    </div>
  );
}
