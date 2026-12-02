'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ClipboardPen } from 'lucide-react';
import { askToCoach, getCoachSquad, getMyCoachRequests, withdrawCoachRequest, type CoachJoinRequest } from '@/lib/api-coaches';
import { AuthApiError } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

const ASK_AGAIN_AFTER_DECLINE_DAYS = 30;

/** `askAgainFrom` is set while the club's recent decline still blocks a new request. */
type Standing = { coachesHere: boolean; request: CoachJoinRequest | null; askAgainFrom: string | null };

function askAgainFrom(request: CoachJoinRequest | null): string | null {
  if (request?.status !== 'DECLINED' || !request.respondedAt) return null;
  const from = new Date(request.respondedAt).getTime() + ASK_AGAIN_AFTER_DECLINE_DAYS * 86_400_000;
  return from > Date.now() ? new Date(from).toISOString() : null;
}

/** On a club's page, a coach asks to join its staff, or sees where their request stands. */
export function CoachJoinCard({ token, org }: { token: string; org: { slug: string; name: string } }) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getCoachSquad(token), getMyCoachRequests(token)])
      .then(([squads, requests]) => {
        if (!active) return;
        const request = requests.find((item) => item.organization?.slug === org.slug) ?? null;
        setStanding({
          coachesHere: squads.some((squad) => squad.organization.slug === org.slug),
          request,
          askAgainFrom: askAgainFrom(request),
        });
      })
      .catch(() => { if (active) setStanding({ coachesHere: false, request: null, askAgainFrom: null }); });
    return () => { active = false; };
  }, [token, org.slug]);

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const request = await askToCoach(token, org.slug, message.trim());
      setStanding({ coachesHere: false, request, askAgainFrom: null });
      setMessage('');
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not send your request. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(request: CoachJoinRequest) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await withdrawCoachRequest(token, request.id);
      setStanding({ coachesHere: false, request: null, askAgainFrom: null });
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not withdraw your request. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const request = standing?.request;

  return (
    <section className="panel p-4" aria-labelledby="coach-join-h">
      <h2 id="coach-join-h" className="flex items-center gap-2 text-lg font-bold">
        <ClipboardPen className="size-5 text-pitch" aria-hidden="true" />Coach at {org.name}
      </h2>
      {standing === null ? (
        <p role="status" className="mt-2 text-sm text-mute">Checking your requests…</p>
      ) : standing.coachesHere ? (
        <p className="mt-2 text-sm">
          You coach here. <Link href="/coach" className="font-semibold text-lake underline">Open my squad</Link>
        </p>
      ) : request?.status === 'PENDING' ? (
        <div className="mt-2 space-y-3">
          <p role="status" className="rounded-lg bg-pitch-soft p-3 text-sm">
            Request sent{request.createdAt ? ` on ${formatDate(request.createdAt)}` : ''}. {org.name}’s admins will answer, and you’ll get a notification.
          </p>
          <button type="button" disabled={busy} onClick={() => void withdraw(request)} className={buttonClass('ghost', 'sm')}>
            Withdraw request
          </button>
        </div>
      ) : standing.askAgainFrom ? (
        <p className="mt-2 text-sm text-mute">
          {org.name} declined your last request. You can ask again from {formatDate(standing.askAgainFrom)}.
        </p>
      ) : (
        <form onSubmit={(event) => void ask(event)} className="mt-2 space-y-3">
          <label htmlFor="coach-join-message" className="text-sm font-semibold">Message to the club (optional)</label>
          <textarea
            id="coach-join-message"
            rows={3}
            maxLength={300}
            className="field"
            placeholder="Which teams you coach, and your experience"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button type="submit" disabled={busy} className={buttonClass('primary', 'md', 'w-full')}>
            {busy ? 'Sending…' : 'Ask to coach here'}
          </button>
          <p className="text-xs text-mute">Once the club accepts, you can follow its athletes and leave notes for them or their guardians.</p>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
