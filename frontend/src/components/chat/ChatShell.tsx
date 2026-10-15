'use client';

import { useState } from 'react';
import { ArrowLeft, CalendarPlus, Send, ShieldCheck } from 'lucide-react';
import type { ChatMessage, Conversation } from '@/lib/types';
import { cn, formatDate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

function Bubble({ m }: { m: ChatMessage }) {
  const mine = m.from === 'me';
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[85%] rounded-2xl px-3 py-2 text-sm', mine ? 'bg-pitch text-white' : m.from === 'guardian' ? 'bg-sun-soft ring-1 ring-sun' : 'bg-white ring-1 ring-line')}>
        <p className={cn('mb-0.5 text-[11px] font-medium', mine ? 'text-white/80' : 'text-mute')}>{m.senderName}</p>
        {m.body && <p className="leading-snug">{m.body}</p>}
        {m.template && (
          <div className="mt-1 rounded-lg bg-chalk p-2 text-ink ring-1 ring-line">
            <p className="flex items-center gap-1 text-xs font-semibold"><CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />Trial request</p>
            <p className="mt-1 font-semibold">{m.template.eventTitle}</p>
            <p className="text-xs text-mute">{formatDate(m.template.date, true)}</p>
            <p className="text-xs text-mute">{m.template.venue}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="min-h-[36px] rounded-md bg-pitch px-3 text-xs font-semibold text-white">Accept</button>
              <button type="button" className="min-h-[36px] rounded-md bg-white px-3 text-xs font-semibold ring-1 ring-line">Decline</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ChatShell({ initial }: { initial: Conversation[] }) {
  const [convs, setConvs] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(null); // null = list on mobile
  const [draft, setDraft] = useState('');
  const active = convs.find((c) => c.id === (activeId ?? convs[0]?.id));

  function send(partial: Pick<ChatMessage, 'body' | 'template'>) {
    if (!active) return;
    const msg: ChatMessage = { id: `local-${Date.now()}`, from: 'me', senderName: 'You', sentAt: new Date().toISOString(), ...partial };
    // Real flow: POST /conversations/:id/messages, then receive others via the Supabase Realtime channel
    setConvs((cs) => cs.map((c) => (c.id === active.id ? { ...c, messages: [...c.messages, msg] } : c)));
  }

  return (
    <div className="panel grid h-[calc(100vh-10rem)] min-h-[480px] overflow-hidden md:grid-cols-[320px_1fr]">
      <ul className={cn('divide-y divide-line overflow-y-auto border-r border-line', activeId ? 'hidden md:block' : 'block')} aria-label="Conversations">
        {convs.map((c) => {
          const last = c.messages[c.messages.length - 1];
          return (
            <li key={c.id}>
              <button type="button" onClick={() => setActiveId(c.id)} aria-current={c.id === active?.id} className={cn('flex w-full items-center gap-3 p-3 text-left hover:bg-pitch-soft', c.id === active?.id && 'md:bg-pitch-soft')}>
                <Avatar name={c.withName} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.withName}</span>
                  <span className="block truncate text-xs text-mute">About {c.aboutAthlete}</span>
                  <span className="block truncate text-sm text-mute">{last?.body ?? 'Trial request'}</span>
                </span>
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
            </div>
            {active.guardianName && (
              <p className="mt-2 flex items-start gap-2 rounded-lg bg-sun-soft p-2 text-xs">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {active.guardianName} (guardian of {active.aboutAthlete}) can see every message in this conversation.
              </p>
            )}
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-chalk p-3" role="log" aria-live="polite">
            {active.messages.map((m) => <Bubble key={m.id} m={m} />)}
          </div>

          <form
            className="space-y-2 border-t border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              send({ body: draft.trim() });
              setDraft('');
            }}
          >
            <button
              type="button"
              onClick={() => send({ template: { kind: 'TRIAL_REQUEST', eventTitle: 'Kigali U-17 open tryout', date: '2026-11-07T08:00:00+02:00', venue: 'Remera Community Pitch' } })}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-semibold ring-1 ring-line hover:bg-pitch-soft"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Send trial request
            </button>
            <div className="flex gap-2">
              <label htmlFor="msg" className="sr-only">Message</label>
              <input id="msg" className="field" placeholder="Write a message" value={draft} onChange={(e) => setDraft(e.target.value)} />
              <button type="submit" aria-label="Send message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-pitch text-white hover:bg-pitch-dark">
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>
      ) : (
        <div className="hidden items-center justify-center p-6 text-sm text-mute md:flex">No conversations yet.</div>
      )}
    </div>
  );
}
