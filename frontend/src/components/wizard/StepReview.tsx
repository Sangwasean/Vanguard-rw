'use client';

import { Pencil } from 'lucide-react';
import { SPORT_CONFIG } from '@/lib/sports';
import { ageFromDob, type Draft } from '@/lib/wizard';

function Section({ title, step, go, children }: { title: string; step: number; go: (i: number) => void; children: React.ReactNode }) {
  return (
    <section className="panel p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" onClick={() => go(step)} className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-lake hover:underline">
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />Edit<span className="sr-only"> {title}</span>
        </button>
      </div>
      {children}
    </section>
  );
}

const Row = ({ k, v }: { k: string; v?: string }) => (
  <div className="flex justify-between gap-4 py-1 text-sm"><dt className="text-mute">{k}</dt><dd className="text-right font-medium">{v || 'Not provided'}</dd></div>
);

export function StepReview({ d, go }: { d: Draft; go: (i: number) => void }) {
  const age = ageFromDob(d.dob);
  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">Check everything below. You can change any section before submitting.</p>

      <Section title="About" step={0} go={go}>
        <dl className="divide-y divide-line">
          <Row k="Name" v={`${d.firstName} ${d.lastName}`} />
          <Row k="Age" v={age !== null ? String(age) : ''} />
          <Row k="Category" v={d.gender === 'FEMALE' ? 'Girls / women' : d.gender === 'MALE' ? 'Boys / men' : ''} />
          <Row k="Location" v={[d.sector, d.district, d.province].filter(Boolean).join(', ')} />
          <Row k="Height / weight" v={[d.heightCm && `${d.heightCm} cm`, d.weightKg && `${d.weightKg} kg`].filter(Boolean).join(', ')} />
        </dl>
      </Section>

      <Section title="Sports" step={2} go={go}>
        <ul className="space-y-2 text-sm">
          {d.sports.map((s) => {
            const det = d.details[s];
            const filled = det ? Object.values(det.attrs).filter(Boolean).length : 0;
            return (
              <li key={s} className="flex justify-between gap-4">
                <span className="font-semibold">{SPORT_CONFIG[s].label}{s === d.primary && d.sports.length > 1 ? ' (main)' : ''}</span>
                <span className="text-mute">{[det?.position, `${filled} stat${filled === 1 ? '' : 's'}`].filter(Boolean).join(', ')}</span>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Videos and milestones" step={3} go={go}>
        <p className="text-sm">{d.clips.length} {d.clips.length === 1 ? 'video' : 'videos'}, {d.milestones.length} {d.milestones.length === 1 ? 'milestone' : 'milestones'}</p>
      </Section>

      <Section title="Verification and privacy" step={4} go={go}>
        <dl className="divide-y divide-line">
          {age !== null && age < 18 && <Row k="Guardian" v={`${d.guardianName}, ${d.guardianPhone}`} />}
          <Row k="ID document" v={d.docType ? `${d.docType}${d.docName ? ` (${d.docName})` : ''}` : 'Will add later'} />
          <Row k="Visible to scouts" v={d.discoverable ? 'Yes' : 'Only with the link'} />
          <Row k="School shown" v={d.showSchool ? 'Yes' : 'No'} />
        </dl>
      </Section>
    </div>
  );
}
