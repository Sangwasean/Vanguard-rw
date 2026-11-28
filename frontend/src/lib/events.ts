import type { EventItem, EventType } from './types';

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  TRYOUT: 'Tryout',
  TRAINING_CAMP: 'Training camp',
  TOURNAMENT: 'Tournament',
  WORKSHOP: 'Workshop',
};

export const spotsLeft = (e: EventItem) => Math.max(0, e.capacity - e.registered);

export const isEligible = (e: EventItem, age: number) => age >= e.minAge && age <= e.maxAge;

/**
 * Demo token only. In production the server signs the token:
 * base64url(registrationId.eventId.exp) + '.' + HMAC_SHA256(secret) and validates it at check-in.
 */
export const makePassToken = (eventId: string, athleteId: string) => `VANGUARD.${eventId}.${athleteId}.DEMO`;
