import type { Metadata } from 'next';
import { FamilySpotlights } from '@/components/spotlights/FamilySpotlights';

export const metadata: Metadata = { title: 'Spotlights' };

export default function Page() {
  return <FamilySpotlights />;
}
