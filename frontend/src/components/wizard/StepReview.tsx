import { Pencil } from 'lucide-react';
import { SPORT_CONFIG } from '@/lib/sports';
import { ageFromDob, type Draft } from '@/lib/wizard';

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
}: {
  d: Draft;
  go: (index: number) => void;
  stepOffset?: number;
}) {
  const age = ageFromDob(d.dob);
  const locationText = [d.village, d.cell, d.sector, d.district, d.province]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-4">
      <Section title="Athlete details" step={0 + stepOffset} go={go}>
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

      <Section title="Sports" step={1 + stepOffset} go={go}>
        <ul className="space-y-1 text-sm">
          {d.sports.map((sport) => {
            const config = SPORT_CONFIG[sport];
            const position = config.positions.find(
              ({ code }) => code === d.details[sport]?.position,
            )?.label;
            return (
              <li key={sport}>
                {[config.label, position, sport === d.primary ? 'Main sport' : null]
                  .filter(Boolean)
                  .join(' · ')}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Milestones" step={3 + stepOffset} go={go}>
        <p className="text-sm text-mute">
          {d.milestones.length ? `${d.milestones.length} added` : 'None added'}
        </p>
      </Section>

      <Section title="Consent" step={4 + stepOffset} go={go}>
        <p className="text-sm text-mute">
          {d.consent ? 'Confirmed' : 'Confirmation needed'}
          {age !== null && age < 18 && d.guardianRelationship
            ? ` · ${d.guardianRelationship === 'parent' ? 'Parent' : 'Legal guardian'}`
            : ''}
        </p>
      </Section>

      <p className="text-sm text-mute">Only you can open this private draft.</p>
    </div>
  );
}
