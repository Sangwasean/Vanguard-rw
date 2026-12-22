'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { API_BASE_URL, request } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

interface ReviewCase {
  id: number;
  kind: 'ABUSE' | 'STAT_DISPUTE';
  subject: string;
  details: string;
  status: string;
  resolution: string | null;
}

const endpoint = API_BASE_URL + '/api/v1/review-cases';

export default function ReportsPage() {
  const { accessToken, ready } = useSession();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ token: string; data: ReviewCase[]; lastPage: number; canReview: boolean }>();
  const current = result?.token === accessToken ? result : undefined;

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    request<{ data: { data: ReviewCase[]; last_page: number }; canReview: boolean }>(endpoint + '?page=' + page, undefined, accessToken)
      .then(({ data, canReview }) => { if (active) setResult({ token: accessToken, data: data.data, lastPage: data.last_page, canReview }); })
      .catch(() => { if (active) setError('Could not load reports.'); });
    return () => { active = false; };
  }, [accessToken, page, revision]);

  async function submit(event: FormEvent<HTMLFormElement>, id?: number) {
    event.preventDefault();
    if (!accessToken) return;
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError('');
    try {
      await request(id ? endpoint + '/' + id : endpoint, input, accessToken, id ? 'PATCH' : 'POST');
      form.reset();
      setPage(1);
      setRevision(value => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the report.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="container-page max-w-3xl space-y-5 py-8">
    <h1 className="text-2xl font-extrabold">Reports and stat disputes</h1>
    {!ready && <p role="status">Loading your account…</p>}
    {ready && !accessToken && <Link href="/login" className={buttonClass('primary', 'md')}>Sign in to submit a report</Link>}
    {accessToken && <>
      <form className="panel space-y-3 p-4" onSubmit={event => void submit(event)}>
        <label className="label">Type<select name="kind" className="field">
          <option value="ABUSE">Abuse or inappropriate content</option>
          <option value="STAT_DISPUTE">Stat dispute</option>
        </select></label>
        <label className="label">Profile, post or match link<input name="subject" className="field" required maxLength={240} /></label>
        <label className="label">Details<textarea name="details" className="field" required minLength={10} maxLength={4000} /></label>
        <button className={buttonClass('primary', 'md')} disabled={busy}>Submit report</button>
      </form>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <h2 className="text-lg font-bold">{current?.canReview ? 'Review queue' : 'Your reports'}</h2>
      {!current && !error && <p role="status">Loading reports…</p>}
      {current?.data.length === 0 && <p className="text-mute">No reports yet.</p>}
      {current?.data.map(item => <article key={item.id} className="panel space-y-2 p-4">
        <h3 className="break-words font-semibold">{item.subject}</h3>
        <p className="text-sm text-mute">{item.kind === 'ABUSE' ? 'Abuse report' : 'Stat dispute'} · {item.status.toLowerCase()}</p>
        <p className="whitespace-pre-wrap break-words text-sm">{item.details}</p>
        {item.resolution && <p className="whitespace-pre-wrap break-words text-sm"><strong>Resolution</strong> {item.resolution}</p>}
        {current.canReview && item.status === 'OPEN' && <form className="space-y-2" onSubmit={event => void submit(event, item.id)}>
          <label className="label">Decision<select name="status" className="field"><option value="RESOLVED">Resolved</option><option value="DISMISSED">Dismissed</option></select></label>
          <label className="label">Resolution shown to the reporter<textarea name="resolution" className="field" required maxLength={2000} /></label>
          <button className={buttonClass('outline', 'sm')} disabled={busy}>Close case</button>
        </form>}
      </article>)}
      {!!current && current.lastPage > 1 && <nav className="flex items-center gap-3" aria-label="Report pages">
        <button className={buttonClass('outline', 'sm')} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>{page} / {current.lastPage}</span>
        <button className={buttonClass('outline', 'sm')} disabled={page >= current.lastPage} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>}
  </main>;
}
