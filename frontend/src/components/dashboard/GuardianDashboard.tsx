'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Check, Plus, X } from 'lucide-react';
import type { DashboardData } from '@/lib/dashboard-data';
import { profileCompleteness } from '@/lib/dashboard-data';
import { buttonClass } from '@/lib/ui';
import { formatDate, fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { Empty, ProgressBar, Section, StatCard } from './parts';

type Decision = 'APPROVED' | 'DENIED' | 'ACCEPTED' | 'DECLINED';

export function GuardianDashboard({ data }: { data: DashboardData }) {
  const kids = data.athletes.filter((a) => data.guardian.childIds.includes(a.id));
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const decide = (id: string, d: Decision) => setDecisions((x) => ({ ...x, [id]: d })); // POST /contact-requests/:id/decision

  const pendingRequests = data.guardian.requests.filter((r) => !decisions[r.id]).length;
  const pendingInvites = data.guardian.invites.filter((i) => !decisions[i.id]).length;
  const regs = data.guardian.registrations
    .map((r) => ({ ...r, event: data.events.find((e) => e.id === r.eventId)! }))
    .filter((r) => r.event);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Athletes" value={kids.length} />
        <StatCard label="Contact requests waiting" value={pendingRequests} tone={pendingRequests ? 'alert' : 'neutral'} />
        <StatCard label="Trial invites waiting" value={pendingInvites} tone={pendingInvites ? 'alert' : 'neutral'} />
        <StatCard label="Event passes" value={regs.length} href="/me/passes" />
      </div>

      <Section id="req-h" title="Requests to contact your athletes">
        {data.guardian.requests.length === 0 ? <Empty>No requests. Scouts must ask you before they can message.</Empty> : (
          <ul className="divide-y divide-line">
            {data.guardian.requests.map((r) => {
              const d = decisions[r.id];
              return (
                <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-semibold">{r.scoutName} <span className="font-normal text-mute">from {r.scoutOrg}</span></p>
                  <p className="text-sm text-mute">Wants to contact <span className="font-medium text-ink">{r.athleteName}</span>, sent {formatDate(r.sentAt)}</p>
                  <p className="mt-1 rounded-lg bg-chalk p-2 text-sm">{r.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <VerifiedBadge compact />
                    {d ? (
                      <span role="status" className="text-sm font-semibold">{d === 'APPROVED' ? 'Approved. You will be included in the chat.' : 'Declined. They were not told your reason.'}</span>
                    ) : (
                      <>
                        <button type="button" onClick={() => decide(r.id, 'APPROVED')} className={buttonClass('primary', 'sm')}><Check className="h-4 w-4" aria-hidden="true" />Approve</button>
                        <button type="button" onClick={() => decide(r.id, 'DENIED')} className={buttonClass('outline', 'sm')}><X className="h-4 w-4" aria-hidden="true" />Decline</button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section id="inv-h" title="Trial invites">
        {data.guardian.invites.length === 0 ? <Empty>No invites yet.</Empty> : (
          <ul className="divide-y divide-line">
            {data.guardian.invites.map((i) => {
              const d = decisions[i.id];
              return (
                <li key={i.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-semibold">{i.eventTitle}</p>
                  <p className="text-sm text-mute">{i.athleteName} is invited by {i.from}. {formatDate(i.date, true)}, {i.venue}</p>
                  <div className="mt-2 flex gap-2">
                    {d ? <span role="status" className="text-sm font-semibold">{d === 'ACCEPTED' ? 'Accepted' : 'Declined'}</span> : (
                      <>
                        <button type="button" onClick={() => decide(i.id, 'ACCEPTED')} className={buttonClass('primary', 'sm')}>Accept invite</button>
                        <button type="button" onClick={() => decide(i.id, 'DECLINED')} className={buttonClass('outline', 'sm')}>Decline</button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section id="kids-h" title="Your athletes" action={<Link href="/athletes/new" className={buttonClass('outline', 'sm')}><Plus className="h-4 w-4" aria-hidden="true" />Add athlete</Link>}>
        <ul className="grid gap-3 md:grid-cols-2">
          {kids.map((a) => {
            const c = profileCompleteness(a);
            return (
              <li key={a.id} className="rounded-xl border border-line p-3">
                <div className="flex items-center gap-3">
                  <Avatar name={fullName(a)} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{fullName(a)}</p>
                    <p className="text-sm text-mute">Age {a.age}, {a.district}</p>
                  </div>
                  {a.verified && <VerifiedBadge compact />}
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-xs"><span className="font-medium">Profile {c.pct}% complete</span></div>
                  <ProgressBar pct={c.pct} label={`${fullName(a)} profile completeness`} />
                  {c.missing.length > 0 && <p className="mt-1 text-xs text-mute">Next: {c.missing[0].toLowerCase()}.</p>}
                </div>
                <div className="mt-3 flex gap-2">
                  <Link href={`/athletes/${a.slug}`} className={buttonClass('outline', 'sm')}>View portfolio</Link>
                  <Link href="/events" className={buttonClass('ghost', 'sm')}>Find events</Link>
                </div>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section id="ev-h" title="Upcoming events" action={<Link href="/me/passes" className="text-sm font-semibold text-pitch-dark hover:underline">Open passes</Link>}>
        {regs.length === 0 ? <Empty>No registrations yet. <Link href="/events" className="font-semibold text-lake underline">Browse events</Link></Empty> : (
          <ul className="divide-y divide-line">
            {regs.map((r) => (
              <li key={r.eventId + r.athlete} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" />
                <div>
                  <Link href={`/events/${r.event.id}`} className="font-semibold hover:underline">{r.event.title}</Link>
                  <p className="text-sm text-mute">{r.athlete}, {formatDate(r.event.startsAt, true)}, {r.event.venue}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
