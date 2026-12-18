'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, KanbanSquare } from 'lucide-react';
import { deleteReport, listReports, RECOMMENDATIONS, REPORT_ATTRIBUTES, type ScoutingReport } from '@/lib/api-recruitment';
import { SPORT_CONFIG } from '@/lib/sports';
import { canViewTalent, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { PageHeader } from '@/components/layout/PageHeader';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** A scout's own scouting reports, newest first. */
export function ScoutingReports() {
  const { apiUser, accessToken, ready } = useSession();
  const allowed = canViewTalent(apiUser);
  const [reports, setReports] = useState<ScoutingReport[] | null>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !allowed) return;
    let active = true;
    listReports(accessToken)
      .then(data => { if (active) setReports(data); })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load your reports.'); });
    return () => { active = false; };
  }, [accessToken, allowed]);

  async function remove(id: string) {
    if (!accessToken || !window.confirm('Delete this report? This cannot be undone.')) return;
    setDeleting(id);
    try {
      await deleteReport(accessToken, id);
      setReports(current => current?.filter(report => report.id !== id) ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the report.');
    } finally {
      setDeleting(null);
    }
  }

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  if (!accessToken || !allowed) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Scouting reports are for verified scouts, coaches and clubs</h1>
          <Link href="/scout" className={buttonClass('primary', 'md', 'mt-5')}>Go to discovery</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page max-w-4xl py-8">
      <PageHeader
        icon={ClipboardList}
        title="Scouting reports"
        description="Your structured evaluations of athletes you watched. Only you can see them."
        actions={<Link href="/scout/pipeline" className={buttonClass('outline', 'md')}><KanbanSquare className="h-4 w-4" aria-hidden="true" />Pipeline</Link>}
      />

      {error && <p role="alert" className="mb-4 text-sm font-medium text-danger">{error}</p>}

      {reports === null && !error ? (
        <p className="text-mute" role="status">Loading your reports…</p>
      ) : reports && reports.length === 0 ? (
        <div className="panel p-8 text-center">
          <p className="font-semibold">No reports yet.</p>
          <p className="mt-1 text-sm text-mute">Open an athlete&apos;s portfolio and choose &ldquo;Write a report&rdquo; after you watch them play.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {reports?.map(report => {
            const recommendation = RECOMMENDATIONS.find(r => r.value === report.recommendation)?.label ?? report.recommendation;
            const position = report.position ? SPORT_CONFIG[report.sport]?.positions.find(p => p.code === report.position)?.label ?? report.position : null;
            return (
              <li key={report.id} className="panel p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">
                      <Link href={`/athletes/${report.athlete.slug}`} className="hover:underline">{report.athlete.firstName} {report.athlete.lastName}</Link>
                    </h2>
                    <p className="text-sm text-mute">
                      {[SPORT_CONFIG[report.sport]?.label, position, `watched ${dateFormat.format(new Date(report.observedOn))}`].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="text-right">
                    {report.averageRating !== null && <p className="text-2xl font-extrabold">{report.averageRating}<span className="text-sm font-medium text-mute">/10</span></p>}
                    <p className="rounded-full bg-pitch-soft px-3 py-1 text-xs font-semibold">{recommendation}</p>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                  {REPORT_ATTRIBUTES.filter(a => report.ratings[a.key] !== undefined).map(a => (
                    <div key={a.key} className="flex justify-between gap-2">
                      <dt className="text-mute">{a.label}</dt>
                      <dd className="font-semibold">{report.ratings[a.key]}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-sm">{report.summary}</p>
                {(report.strengths || report.weaknesses) && (
                  <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                    {report.strengths && <p><span className="font-semibold">Strengths: </span>{report.strengths}</p>}
                    {report.weaknesses && <p><span className="font-semibold">To improve: </span>{report.weaknesses}</p>}
                  </div>
                )}
                <div className="mt-4 flex gap-2">
                  <Link href={`/scout/reports/new?report=${report.id}`} className={buttonClass('outline', 'sm')}>Edit</Link>
                  <button type="button" onClick={() => void remove(report.id)} disabled={deleting === report.id} className={buttonClass('ghost', 'sm', 'text-danger')}>Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
