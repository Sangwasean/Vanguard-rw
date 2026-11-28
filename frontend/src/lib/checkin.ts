import { makePassToken } from './events';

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

/** Demo-only short code. In production the server issues random codes with the pass. */
export function shortCode(token: string): string {
  let h = 5381;
  for (const ch of token) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(36).toUpperCase().padStart(6, '0').slice(-6);
}

const PEOPLE = [
  { athleteId: 'a-aline', name: 'Aline Uwase', age: 16, verified: true },
  { athleteId: 'a-david', name: 'David Mugisha', age: 14, verified: true },
  { athleteId: 'x-olivier', name: 'Olivier Hakizimana', age: 16, verified: false },
  { athleteId: 'x-yvonne', name: 'Yvonne Uwera', age: 15, verified: true },
  { athleteId: 'x-samuel', name: 'Samuel Nkurunziza', age: 17, verified: true },
  { athleteId: 'x-beata', name: 'Beata Mukashema', age: 13, verified: false },
  { athleteId: 'x-innocent', name: 'Innocent Tuyisenge', age: 17, verified: true },
  { athleteId: 'x-clarisse', name: 'Clarisse Umutoni', age: 12, verified: true },
];

/**
 * Replace with GET /events/:id/registrations. Aline and David are in every list so the
 * passes on the "My passes" page can be scanned during testing.
 */
export function getAttendees(eventId: string): Attendee[] {
  return PEOPLE.map((p) => {
    const token = makePassToken(eventId, p.athleteId);
    return { id: p.athleteId, ...p, token, code: shortCode(token) };
  });
}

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