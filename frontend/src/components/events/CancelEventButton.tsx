'use client';

import { useState } from 'react';
import { cancelEvent, type ApiEvent } from '@/lib/api-events';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

/**
 * Cancels an event after confirmation. The event and its passes are kept so families can see what happened.
 */
export function CancelEventButton({
  event,
  onCancelled,
  size = 'sm',
}: {
  event: Pick<ApiEvent, 'id' | 'title' | 'registered' | 'cancelled'>;
  onCancelled: (event: ApiEvent) => void;
  size?: 'sm' | 'md';
}) {
  const { accessToken } = useSession();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  if (event.cancelled) return null;

  async function cancel() {
    if (!accessToken || busy) return;
    const families = event.registered === 1 ? '1 registered athlete' : `${event.registered} registered athletes`;
    if (!window.confirm(`Cancel “${event.title}”? ${families} will see that it was cancelled. This cannot be undone.`)) return;
    setBusy(true);
    setFailure('');
    try {
      onCancelled(await cancelEvent(accessToken, event.id));
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not cancel the event.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" disabled={busy} onClick={() => void cancel()} className={buttonClass('ghost', size, 'text-danger')}>
        {busy ? 'Cancelling…' : 'Cancel event'}
      </button>
      {failure && <span role="alert" className="text-xs text-danger">{failure}</span>}
    </span>
  );
}
