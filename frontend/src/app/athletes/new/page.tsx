import { redirect } from 'next/navigation';

/** Adding an athlete now happens in a modal on the dashboard; old links and bookmarks land there. */
export default function NewAthletePage() {
  redirect('/dashboard?add=athlete');
}
