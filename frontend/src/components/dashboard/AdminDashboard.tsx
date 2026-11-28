'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { DashboardData } from '@/lib/dashboard-data';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Empty, Section, StatCard } from './parts';

export function AdminDashboard({ data }: { data: DashboardData }) {
  const [scouts, setScouts] = useState<Record<string, 'APPROVED' | 'REJECTED'>>({});
  const [reports, setReports] = useState<Record<string, 'REMOVED' | 'DISMISSED'>>({});
  const openScouts = data.admin.scoutApprovals.filter((s) => !scouts[s.id]).length;
  const openReports = data.admin.reports.filter((r) => !reports[r.id]).length;
  const mismatches = data.verifications.filter((v) => v.claimedDob !== v.documentDob).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="ID checks waiting" value={data.verifications.length} href="/admin/verifications" tone={data.verifications.length ? 'alert' : 'neutral'} />
        <StatCard label="Scouts to approve" value={openScouts} tone={openScouts ? 'alert' : 'neutral'} />
        <StatCard label="Open reports" value={openReports} tone={openReports ? 'alert' : 'neutral'} />
        <StatCard label="Total users" value={data.admin.usersTotal.toLocaleString('en-US')} />
      </div>

      <Section id="idq-h" title="ID checks" action={<Link href="/admin/verifications" className={buttonClass('outline', 'sm')}>Open queue</Link>}>
        <p className="text-sm">{data.verifications.length} waiting.{mismatches > 0 && (
          <span className="ml-1 inline-flex items-center gap-1 font-semibold text-danger"><AlertTriangle className="h-4 w-4" aria-hidden="true" />{mismatches} with a date of birth that does not match the document.</span>
        )}</p>
      </Section>

      <Section id="sc-h" title="Scout and coach credentials">
        {data.admin.scoutApprovals.length === 0 ? <Empty>Nobody is waiting for approval.</Empty> : (
          <ul className="divide-y divide-line">
            {data.admin.scoutApprovals.map((s) => {
              const d = scouts[s.id];
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-sm text-mute">{s.org}. {s.document}, sent {formatDate(s.submittedAt)}</p>
                  </div>
                  {d ? <span role="status" className="text-sm font-semibold">{d === 'APPROVED' ? 'Approved' : 'Rejected'}</span> : (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setScouts((x) => ({ ...x, [s.id]: 'APPROVED' }))} className={buttonClass('primary', 'sm')}><Check className="h-4 w-4" aria-hidden="true" />Approve</button>
                      <button type="button" onClick={() => setScouts((x) => ({ ...x, [s.id]: 'REJECTED' }))} className={buttonClass('outline', 'sm')}><X className="h-4 w-4" aria-hidden="true" />Reject</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section id="rep-h" title="Reported content">
        {data.admin.reports.length === 0 ? <Empty>No reports.</Empty> : (
          <ul className="divide-y divide-line">
            {data.admin.reports.map((r) => {
              const d = reports[r.id];
              return (
                <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-semibold">{r.target}: {r.reason}</p>
                  <p className="mt-1 rounded-lg bg-chalk p-2 text-sm">{r.excerpt}</p>
                  <p className="mt-1 text-xs text-mute">Reported by {r.reporter}, {formatDate(r.at)}</p>
                  <div className="mt-2 flex gap-2">
                    {d ? <span role="status" className="text-sm font-semibold">{d === 'REMOVED' ? 'Content removed' : 'Dismissed'}</span> : (
                      <>
                        <button type="button" onClick={() => setReports((x) => ({ ...x, [r.id]: 'REMOVED' }))} className={buttonClass('danger', 'sm')}>Remove content</button>
                        <button type="button" onClick={() => setReports((x) => ({ ...x, [r.id]: 'DISMISSED' }))} className={buttonClass('outline', 'sm')}>Dismiss</button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}
