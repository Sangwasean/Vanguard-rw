import type { EventItem, EventType } from './types';

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  TRYOUT: 'Tryout',
  TRAINING_CAMP: 'Training camp',
  TOURNAMENT: 'Tournament',
  WORKSHOP: 'Workshop',
  MATCH: 'Match',
};

export const spotsLeft = (e: EventItem) => Math.max(0, e.capacity - e.registered);

export const isEligible = (e: EventItem, age: number) => age >= e.minAge && age <= e.maxAge;
