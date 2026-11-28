
export interface Attendee {
  id: string;
  athleteId: string;
  name: string;
  age: number;
  verified: boolean;
  token: string; // what the QR code contains
  code: string;  // short backup code for gates with no camera
}

export interface CheckinRecord { attendeeId: string; at: string; synced: boolean; method: 'scan' | 'manual' }

export type ScanResult =
  | { kind: 'ok'; attendee: Attendee }
  | { kind: 'wrong-event'; otherEventId: string }
  | { kind: 'not-registered' }
  | { kind: 'invalid' };

/** Accepts the full QR text or the 6-character backup code. */
export function resolveScan(raw: string, eventId: string, attendees: Attendee[]): ScanResult {
  const text = raw.trim();
  if (!text) return { kind: 'invalid' };

  if (text.startsWith('VANGUARD.')) {
    const [, evId] = text.split('.');
    if (evId !== eventId) return { kind: 'wrong-event', otherEventId: evId ?? '' };
    const found = attendees.find((a) => a.token === text);
    return found ? { kind: 'ok', attendee: found } : { kind: 'not-registered' };
  }

  const byCode = attendees.find((a) => a.code === text.toUpperCase());
  return byCode ? { kind: 'ok', attendee: byCode } : { kind: 'invalid' };
}

export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kigali', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));