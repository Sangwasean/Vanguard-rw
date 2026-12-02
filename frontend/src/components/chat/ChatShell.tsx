'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarPlus, Lock, Send, ShieldCheck } from 'lucide-react';
import type { ShellConversation, ShellMessage, TrialInvite } from '@/lib/api-messaging';
import { buttonClass } from '@/lib/ui';
import { cn, formatDate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { MessageBody } from './MessageBody';

/** Callbacks that connect the shell to the signed-in user's real conversations. */
export interface LiveChatHandlers {
  onOpen: (conversationId: string) => void;
  onSend: (conversationId: string, payload: { body?: string; trial?: TrialInvite }) => Promise<void>;
  onAnswerTrial: (conversationId: string, messageId: string, accepted: boolean) => Promise<void>;
  onClose: (conversationId: string) => Promise<void>;
}

function Bubble({ m, onAnswer }: { m: ShellMessage; onAnswer?: (accepted: boolean) => void }) {
  const mine = m.from === 'me';
  const response = m.template?.response;
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[85%] rounded-2xl px-3 py-2 text-sm', mine ? 'bg-pitch text-white' : m.from === 'guardian' ? 'bg-sun-soft ring-1 ring-sun' : 'bg-white ring-1 ring-line')}>
        <p className={cn('mb-0.5 text-[11px] font-medium', mine ? 'text-white/80' : 'text-mute')}>{m.senderName}</p>
        {m.body && <p className="whitespace-pre-line break-words leading-snug"><MessageBody body={m.body} /></p>}
        {m.template && (
          <div className="mt-1 rounded-lg bg-chalk p-2 text-ink ring-1 ring-line">
            <p className="flex items-center gap-1 text-xs font-semibold"><CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />Trial request</p>
            <p className="mt-1 font-semibold">{m.template.eventTitle}</p>
            <p className="text-xs text-mute">{formatDate(m.template.date, true)}</p>
            <p className="text-xs text-mute">{m.template.venue}</p>
            {response ? (
              <p className="mt-2 text-xs font-semibold">{response === 'ACCEPTED' ? 'Invitation accepted' : 'Invitation declined'}</p>
            ) : onAnswer ? (
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => onAnswer(true)} className="min-h-[36px] rounded-md bg-pitch px-3 text-xs font-semibold text-white">Accept</button>
                <button type="button" onClick={() => onAnswer(false)} className="min-h-[36px] rounded-md bg-white px-3 text-xs font-semibold ring-1 ring-line">Decline</button>
              </div>
            ) : (
              <p className="mt-2 text-xs text-mute">Waiting for a response</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TrialForm({ onSubmit, onCancel, busy }: { onSubmit: (trial: TrialInvite) => void; onCancel: () => void; busy: boolean }) {
  const [eventTitle, setEventTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [venue, setVenue] = useState('');
  const ready = eventTitle.trim() && startsAt && venue.trim();

  return (
    <fieldset className="space-y-2 rounded-lg bg-chalk p-3 ring-1 ring-line">
      <legend className="sr-only">Trial invite</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs font-medium">Event
          <input className="field mt-1" maxLength={120} value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="U-17 open tryout" />
        </label>
        <label className="text-xs font-medium">Date and time
          <input className="field mt-1" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </label>
        <label className="text-xs font-medium">Venue
          <input className="field mt-1" maxLength={120} value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Remera Community Pitch" />
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={buttonClass('ghost', 'sm')}>Cancel</button>
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => onSubmit({ eventTitle: eventTitle.trim(), startsAt: new Date(startsAt).toISOString(), venue: venue.trim() })}
          className={buttonClass('primary', 'sm')}
        >
          Send trial invite
        </button>
      </div>
    </fieldset>
  );
}

export function ChatShell({ initial: convs, live }: { initial: ShellConversation[]; live: LiveChatHandlers }) {
  const [activeId, setActiveId] = useState<string | null>(null); // null = list on mobile
  const [draft, setDraft] = useState('');
  const [trialOpen, setTrialOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = convs.find((c) => c.id === (activeId ?? convs[0]?.id));
  const activeKey = active?.id;

  // Switching conversations closes the trial form and clears any error from the previous one.
  const [shownKey, setShownKey] = useState(activeKey);
  if (shownKey !== activeKey) {
    setShownKey(activeKey);
    setTrialOpen(false);
    setError('');
  }

  useEffect(() => {
    if (activeKey) live.onOpen(activeKey);
    // Only re-run when the open conversation changes, not when the handlers object is recreated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Try again.');
      throw cause;
    } finally {
      setBusy(false);
    }
  }

  async function send(payload: { body?: string; trial?: TrialInvite }) {
    if (!active) return;
    await run(() => live.onSend(active.id, payload));
  }

  const canSendTrial = Boolean(active?.canSendTrial);

  return (
    <div className="panel grid h-[calc(100dvh-19rem)] min-h-[440px] md:h-[calc(100dvh-16rem)] overflow-hidden md:grid-cols-[320px_1fr]">
      <ul className={cn('divide-y divide-line overflow-y-auto border-r border-line', activeId ? 'hidden md:block' : 'block')} aria-label="Conversations">
        {convs.length === 0 && <li className="p-4 text-sm text-mute">No conversations yet. They appear here once a contact request is approved.</li>}
        {convs.map((c) => {
          const last = c.messages[c.messages.length - 1];
          const preview = c.lastPreview ?? last?.body ?? 'Trial request';
          return (
            <li key={c.id}>
              <button type="button" onClick={() => setActiveId(c.id)} aria-current={c.id === active?.id} className={cn('flex w-full items-center gap-3 p-3 text-left hover:bg-pitch-soft', c.id === active?.id && 'md:bg-pitch-soft')}>
                <Avatar name={c.withName} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.withName}</span>
                  <span className="block truncate text-xs text-mute">About {c.aboutAthlete}</span>
                  <span className="block truncate text-sm text-mute">{c.closed ? `Closed · ${preview}` : preview}</span>
                </span>
                {!!c.unread && c.id !== active?.id && (
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-pitch px-1.5 text-xs font-bold text-white">
                    {c.unread}<span className="sr-only"> unread</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {active ? (
        <section className={cn('flex min-h-0 flex-col', activeId ? 'flex' : 'hidden md:flex')} aria-label={`Conversation with ${active.withName}`}>
          <header className="border-b border-line p-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setActiveId(null)} aria-label="Back to conversations" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-pitch-soft md:hidden">
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">{active.withName}{active.verified && <VerifiedBadge compact />}</p>
                <p className="truncate text-xs text-mute">{active.withRole}</p>
              </div>
              {!active.closed && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Close this conversation? Neither of you will be able to send more messages.')) {
                      void run(() => live.onClose(active.id)).catch(() => {});
                    }
                  }}
                  className={buttonClass('ghost', 'sm')}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Close
                </button>
              )}
            </div>
            {active.guardianName && (
              <p className="mt-2 flex items-start gap-2 rounded-lg bg-sun-soft p-2 text-xs">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {active.guardianName} (guardian of {active.aboutAthlete}) can see every message in this conversation.
              </p>
            )}
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-chalk p-3" role="log" aria-live="polite">
            {active.messages.map((m) => (
              <Bubble
                key={m.id}
                m={m}
                onAnswer={active.canAnswerTrials && m.from !== 'me' && m.template && !m.template.response
                  ? (accepted) => void run(() => live.onAnswerTrial(active.id, m.id, accepted)).catch(() => {})
                  : undefined}
              />
            ))}
          </div>

          {active.closed ? (
            <p className="flex items-center gap-2 border-t border-line p-3 text-sm text-mute">
              <Lock className="h-4 w-4" aria-hidden="true" />
              This conversation is closed. No more messages can be sent.
            </p>
          ) : (
            <form
              className="space-y-2 border-t border-line p-3"
              onSubmit={(e) => {
                e.preventDefault();
                const body = draft.trim();
                if (!body || busy) return;
                void send({ body }).then(() => setDraft(''), () => {});
              }}
            >
              {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-danger">{error}</p>}
              {canSendTrial && (trialOpen ? (
                <TrialForm
                  busy={busy}
                  onCancel={() => setTrialOpen(false)}
                  onSubmit={(trial) => void send({ trial }).then(() => setTrialOpen(false), () => {})}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setTrialOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-semibold ring-1 ring-line hover:bg-pitch-soft"
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Send trial request
                </button>
              ))}
              <div className="flex gap-2">
                <label htmlFor="msg" className="sr-only">Message</label>
                <input id="msg" className="field" maxLength={1000} placeholder="Write a message" value={draft} onChange={(e) => setDraft(e.target.value)} />
                <button type="submit" disabled={busy} aria-label="Send message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-pitch text-white hover:bg-pitch-dark">
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        <div className="hidden items-center justify-center p-6 text-sm text-mute md:flex">No conversations yet.</div>
      )}
    </div>
  );
}
