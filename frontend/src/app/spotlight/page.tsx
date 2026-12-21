import type { Metadata } from 'next';
import { SpotlightPage } from '@/components/spotlights/SpotlightPage';

export const metadata: Metadata = { title: 'Young talent spotlight', description: 'Young athletes standing out in verified matches across Rwanda.' };

export default function Page() {
  return <SpotlightPage />;
}
