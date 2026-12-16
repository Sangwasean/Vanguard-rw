import type { Metadata } from 'next';
import { NotFoundScreen } from '@/components/errors/NotFoundScreen';

export const metadata: Metadata = { title: 'Page not found' };

/** A page exists for the address but its record does not (for example an event id that was never created). */
export default function NotFound() {
  return <NotFoundScreen overlay />;
}
