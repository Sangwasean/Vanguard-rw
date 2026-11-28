import { ATHLETES, CONVERSATIONS, EVENTS, MY_CHILDREN, POSTS, VERIFICATIONS } from './mock-data';
import type {
  Athlete, ChildOption, Conversation, EventItem, Post, VerificationItem,
} from './types';

/**
 * Data access layer. Every function currently returns mock data.
 * When the backend is ready, replace each body with a fetch to the matching endpoint
 * from the spec (section 3.2), for example:
 *
 *   const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/events`, { next: { revalidate: 60 } });
 *   return res.json();
 *
 * Pages and components only import from this file, so nothing else needs to change.
 */

export async function getAthletes(): Promise<Athlete[]> { return ATHLETES; }                      // GET /discover/athletes
export async function getAthlete(slug: string): Promise<Athlete | undefined> {                   // GET /athletes/:slug
  return ATHLETES.find((a) => a.slug === slug);
}
export async function getEvents(): Promise<EventItem[]> { return EVENTS; }                        // GET /events
export async function getEvent(id: string): Promise<EventItem | undefined> {                     // GET /events/:id
  return EVENTS.find((e) => e.id === id);
}
export async function getFeed(): Promise<Post[]> { return POSTS; }                               // GET /feed
export async function getConversations(): Promise<Conversation[]> { return CONVERSATIONS; }     // GET /conversations
export async function getPendingVerifications(): Promise<VerificationItem[]> { return VERIFICATIONS; } // GET /admin/verifications
export async function getMyChildren(): Promise<ChildOption[]> { return MY_CHILDREN; }            // GET /me/athletes
