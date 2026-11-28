'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Megaphone } from 'lucide-react';
import type { Announcement, DashboardData } from '@/lib/dashboard-data';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { Empty, Section, StatCard } from './parts';

export function OrgDashboard({ data }: { data: DashboardData }) {
  const { org } = data;
  const [posts, setPosts] = useState<Announcement[]>(org.announcements);
  const [text, setText] = useState('');
  const hosted = data.events.filter((e) => org.hostedEventIds.includes(e.id));
  const awaiting = org.roster.filter((r) => !r.guardianConfirmed).length;
  const unverified = org.roster.filter((r) => !r.verified).length;

  function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setPosts((p) => [{ id: `local-${Date.now()}`, body: text.trim(), date: new Date().toISOString() }, ...p]); // POST /orgs/:id/announcements
    setText('');
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Athletes on roster" value={org.roster.length} />
        <StatCard label="Waiting for guardian" value={awaiting} tone={awaiting ? 'alert' : 'neutral'} />
        <StatCard label="IDs not verified" value={unverified} />
        <StatCard label="Events hosted" value={hosted.length} />
      </div>

      <Section id="roster-h" title={`${org.name} roster`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-mute">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">Athlete</th>
                <th scope="col" className="px-3 py-2 font-medium">Group</th>
                <th scope="col" className="px-3 py-2 font-medium">ID</th>
                <th scope="col" className="px-3 py-2 font-medium">Guardian confirmed</th>
              </tr>
            </thead>
            <tbody>
              {org.roster.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <th scope="row" className="py-2.5 pr-3 font-semibold">
                    {r.slug ? <Link href={`/athletes/${r.slug}`} className="hover:underline">{r.name}</Link> : r.name}
                    <span className="block text-xs font-normal text-mute">{r.sport}</span>
                  </th>
                  <td className="px-3 py-2.5">{r.ageGroup}</td>
                  <td className="px-3 py-2.5">{r.verified ? <Chip tone="sun">Verified</Chip> : <Chip>Not verified</Chip>}</td>
                  <td className="px-3 py-2.5">{r.guardianConfirmed ? <Chip tone="green">Confirmed</Chip> : <Chip>Waiting</Chip>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-mute">An athlete appears as affiliated on their public portfolio only after their guardian confirms.</p>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section id="ann-h" title="Announcements">
          <form onSubmit={publish} className="mb-4">
            <label htmlFor="ann" className="label">Post to your followers</label>
            <textarea id="ann" rows={3} className="field py-2" placeholder="Trial dates, results, schedule changes" value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className={buttonClass('primary', 'md', 'mt-2')}><Megaphone className="h-4 w-4" aria-hidden="true" />Post announcement</button>
          </form>
          {posts.length === 0 ? <Empty>No announcements yet.</Empty> : (
            <ul className="space-y-3">
              {posts.map((p) => (
                <li key={p.id} className="rounded-lg bg-chalk p-3 text-sm">
                  <p>{p.body}</p>
                  <p className="mt-1 text-xs text-mute">{formatDate(p.date)}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="hosted-h" title="Events you host" action={<Link href="/events/new" className={buttonClass('outline', 'sm')}>Create event</Link>}>
          {hosted.length === 0 ? <Empty>No events yet.</Empty> : (
            <ul className="divide-y divide-line">
              {hosted.map((e) => (
                <li key={e.id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link href={`/events/${e.id}`} className="font-semibold hover:underline">{e.title}</Link>
                  <p className="text-sm text-mute">{formatDate(e.startsAt, true)}, {e.registered} of {e.capacity} registered</p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
