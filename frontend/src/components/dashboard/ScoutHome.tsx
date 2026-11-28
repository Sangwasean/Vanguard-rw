import Link from 'next/link';
import { Clock, Search } from 'lucide-react';
import type { DashboardData } from '@/lib/dashboard-data';
import { buttonClass } from '@/lib/ui';
import { formatDate, fullName } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { Empty, Section, StatCard } from './parts';

const STATUS = { PENDING: ['Waiting for guardian', 'neutral'], APPROVED: ['Approved, you can message', 'green'], DENIED: ['Declined', 'neutral'] } as const;

export function ScoutHome({ data }: { data: DashboardData }) {
  const { scout, athletes } = data;
  const byId = (id: string) => athletes.find((a) => a.id === id)!;
  const pending = scout.sent.filter((s) => s.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      <p className="flex flex-wrap items-center gap-2 rounded-lg bg-pitch-soft p-3 text-sm">
        <VerifiedBadge /> Your credentials are verified, so you can request contact and send trial invites.
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="On your shortlist" value={scout.shortlistIds.length} href="/scout" />
        <StatCard label="Requests waiting" value={pending} />
        <StatCard label="Trials sent" value={scout.trialsSent} />
        <StatCard label="Saved searches" value={scout.searches.length} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/scout" className={buttonClass('primary', 'md')}><Search className="h-4 w-4" aria-hidden="true" />Search talent</Link>
        <Link href="/inbox" className={buttonClass('outline', 'md')}>Open messages</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section id="ss-h" title="Saved searches">
          <ul className="divide-y divide-line">
            {scout.searches.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <Link href={s.href} className="font-medium hover:underline">{s.name}</Link>
                <Chip tone="green">{s.matches} {s.matches === 1 ? 'match' : 'matches'}</Chip>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="sent-h" title="Contact requests you sent">
          {scout.sent.length === 0 ? <Empty>No requests yet. Open an athlete portfolio and choose Request contact.</Empty> : (
            <ul className="divide-y divide-line">
              {scout.sent.map((s) => (
                <li key={s.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="font-medium">{s.athleteName}</p>
                  <p className="flex items-center gap-1 text-sm text-mute"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{STATUS[s.status][0]}, sent {formatDate(s.sentAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section id="short-h" title="Your shortlist" action={<Link href="/scout" className="text-sm font-semibold text-pitch-dark hover:underline">Manage in Discover</Link>}>
        <ul className="grid gap-3 sm:grid-cols-3">
          {scout.shortlistIds.map(byId).map((a) => (
            <li key={a.id} className="rounded-xl border border-line p-3">
              <Link href={`/athletes/${a.slug}`} className="font-semibold hover:underline">{fullName(a)}</Link>
              <p className="text-sm text-mute">Age {a.age}, {a.district}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="recent-h" title="Recently viewed">
        <ul className="flex flex-wrap gap-2">
          {scout.recentIds.map(byId).map((a) => (
            <li key={a.id}><Link href={`/athletes/${a.slug}`} className="inline-flex min-h-[40px] items-center rounded-full bg-chalk px-3 text-sm font-medium ring-1 ring-line hover:bg-pitch-soft">{fullName(a)}</Link></li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
