'use client';

import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { getAthleteHistory, type RecordChange } from '@/lib/api-registrars';
import { formatDate } from '@/lib/utils';
import { Empty, Section } from '@/components/dashboard/parts';

const ACTION_LABEL: Record<RecordChange['action'], string> = {
  CREATED: 'Created the profile',
  UPDATED: 'Updated',
  CONFIRMED: 'Confirmed the profile',
};

const FIELD_LABEL: Record<string, string> = {
  firstName: 'First name',
  lastName: 'Last name',
  dateOfBirth: 'Date of birth',
  gender: 'Category',
  location: 'Location',
  bio: 'Bio',
  sports: 'Sports',
  milestones: 'Milestones',
  published: 'Published',
};

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.length ? value.join('; ') : '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

/** Who created or changed an athlete's record. Shown to the family and to the registrars who manage the athlete. */
export function AthleteHistory({ token, slug }: { token: string; slug: string }) {
  const [changes, setChanges] = useState<RecordChange[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getAthleteHistory(token, slug)
      .then((list) => { if (active) setChanges(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token, slug]);

  return (
    <Section id={`history-${slug}`} title="Change history" icon={History} description="Every change to this athlete’s record, newest first.">
      {failed ? (
        <Empty>Could not load the history.</Empty>
      ) : changes === null ? (
        <p className="text-sm text-mute" role="status">Loading history…</p>
      ) : changes.length === 0 ? (
        <Empty>No changes recorded yet.</Empty>
      ) : (
        <ol className="space-y-4 border-l border-line pl-4">
          {changes.map((change) => {
            const isDiff = change.action === 'UPDATED';
            return (
              <li key={change.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-pitch ring-4 ring-white" aria-hidden="true" />
                <p className="text-sm">
                  <span className="font-semibold">{change.by?.name ?? 'Someone'}</span>
                  {change.by?.organization ? <span className="text-mute"> ({change.by.organization})</span> : null}
                  {' · '}{ACTION_LABEL[change.action]}
                </p>
                {change.at && <p className="text-xs text-mute">{formatDate(change.at, true)}</p>}
                {isDiff && (
                  <dl className="mt-2 space-y-1 text-xs">
                    {Object.entries(change.changes).map(([field, value]) => {
                      const diff = value as { from?: unknown; to?: unknown };
                      return (
                        <div key={field} className="rounded-lg bg-chalk px-2.5 py-1.5">
                          <dt className="font-semibold">{FIELD_LABEL[field] ?? field}</dt>
                          <dd className="text-mute"><span className="line-through">{show(diff.from)}</span> → <span className="text-ink">{show(diff.to)}</span></dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Section>
  );
}
