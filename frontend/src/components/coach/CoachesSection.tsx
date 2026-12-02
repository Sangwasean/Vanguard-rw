'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Check, UserPlus, X } from 'lucide-react';
import {
  acceptCoachRequest, addCoach, declineCoachRequest, getClubCoachRequests, getOrganizationCoaches, removeCoach,
  type Coach, type CoachJoinRequest,
} from '@/lib/api-coaches';
import { AuthApiError } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

/**
 * Club admins add coaches to the club's staff, or answer coaches who asked to join. The person signs up with “Coach a
 * team” first; coaches can then follow the club's athletes and keep notes their families can read.
 */
export function CoachesSection({ token, orgSlug, orgName }: { token: string; orgSlug: string; orgName: string }) {
  const [coaches, setCoaches] = useState<Coach[] | null>(null);
  const [requests, setRequests] = useState<CoachJoinRequest[]>([]);
  const [answering, setAnswering] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    getOrganizationCoaches(token, orgSlug)
      .then((list) => { if (active) setCoaches(list); })
      .catch(() => { if (active) setCoaches([]); });
    getClubCoachRequests(token, orgSlug)
      .then((list) => { if (active) setRequests(list); })
      .catch(() => { /* no requests shown */ });
    return () => { active = false; };
  }, [token, orgSlug]);

  async function answer(request: CoachJoinRequest, accept: boolean) {
    if (answering) return;
    setAnswering(request.id);
    setMessage(null);
    const name = request.coach?.name ?? 'This coach';
    try {
      if (accept) {
        const coach = await acceptCoachRequest(token, orgSlug, request.id);
        setCoaches((list) => [...(list ?? []), coach]);
        setMessage({ tone: 'ok', text: `${coach.name} is now a coach at ${orgName}.` });
      } else {
        await declineCoachRequest(token, orgSlug, request.id);
        setMessage({ tone: 'ok', text: `You declined ${name}’s request. They have been told.` });
      }
      setRequests((list) => list.filter((item) => item.id !== request.id));
    } catch (cause) {
      setMessage({ tone: 'error', text: cause instanceof AuthApiError ? cause.message : 'Could not answer this request.' });
    } finally {
      setAnswering(null);
    }
  }

  async function appoint(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const coach = await addCoach(token, orgSlug, email.trim(), title.trim());
      setCoaches((list) => [...(list ?? []), coach]);
      setEmail('');
      setTitle('');
      setMessage({ tone: 'ok', text: `${coach.name} is now a coach at ${orgName}.` });
    } catch (cause) {
      setMessage({ tone: 'error', text: cause instanceof AuthApiError ? cause.message : 'Could not add this coach.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(coach: Coach) {
    if (!window.confirm(`Remove ${coach.name} from ${orgName}’s coaches? They will lose access to the club’s athletes.`)) return;
    try {
      await removeCoach(token, orgSlug, coach.id);
      setCoaches((list) => (list ?? []).filter((item) => item.id !== coach.id));
    } catch {
      setMessage({ tone: 'error', text: 'Could not remove this coach.' });
    }
  }

  return (
    <div>
      <h3 className="font-bold">Coaches</h3>
      <p className="mt-0.5 text-sm text-mute">
        Coaches follow {orgName}’s athletes and leave notes for athletes or their guardians. Ask coaches to sign up with “Create coach profile” first.
      </p>
      {requests.length > 0 && (
        <div className="mt-3 rounded-2xl border border-sun/40 bg-sun-soft/40 p-3">
          <p className="text-sm font-semibold">
            {requests.length === 1 ? '1 coach is asking to join' : `${requests.length} coaches are asking to join`}
          </p>
          <ul className="mt-2 divide-y divide-line/70">
            {requests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{request.coach?.name}</span>
                  <span className="block truncate text-xs text-mute">
                    {request.coach?.email}{request.createdAt ? ` · asked ${formatDate(request.createdAt)}` : ''}
                  </span>
                  {request.message && <span className="mt-1 block text-sm">“{request.message}”</span>}
                </span>
                <span className="flex gap-2">
                  <button type="button" disabled={answering !== null} onClick={() => void answer(request, true)} className={buttonClass('primary', 'sm')}>
                    <Check className="size-4" aria-hidden="true" />Accept
                  </button>
                  <button type="button" disabled={answering !== null} onClick={() => void answer(request, false)} className={buttonClass('ghost', 'sm')}>
                    <X className="size-4" aria-hidden="true" />Decline
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <form onSubmit={(event) => void appoint(event)} className="mt-3 flex flex-wrap gap-2">
        <label htmlFor={`coach-email-${orgSlug}`} className="sr-only">Coach email</label>
        <input
          id={`coach-email-${orgSlug}`}
          type="email"
          className="field min-w-[220px] flex-1"
          placeholder="Their Vanguard account email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label htmlFor={`coach-title-${orgSlug}`} className="sr-only">Coach title (optional)</label>
        <input
          id={`coach-title-${orgSlug}`}
          type="text"
          maxLength={60}
          className="field min-w-[200px] flex-1"
          placeholder="Title (optional), e.g. U16 coach"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button type="submit" disabled={busy || !email.trim()} className={buttonClass('primary', 'md')}>
          <UserPlus className="size-4" aria-hidden="true" />{busy ? 'Adding…' : 'Add coach'}
        </button>
      </form>
      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'} className={message.tone === 'error' ? 'mt-2 text-sm text-danger' : 'mt-2 text-sm text-pitch-dark'}>
          {message.text}
        </p>
      )}
      {coaches === null ? (
        <p className="mt-3 text-sm text-mute" role="status">Loading coaches…</p>
      ) : coaches.length === 0 ? (
        <p className="mt-3 text-sm text-mute">No coaches yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          {coaches.map((coach) => (
            <li key={coach.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{coach.name}{coach.title ? <span className="font-normal text-mute"> · {coach.title}</span> : null}</span>
                <span className="block truncate text-xs text-mute">
                  {coach.email}{coach.appointedAt ? ` · since ${formatDate(coach.appointedAt)}` : ''}
                </span>
              </span>
              <button type="button" onClick={() => void remove(coach)} className={buttonClass('ghost', 'sm')}>
                <X className="size-4" aria-hidden="true" />Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
