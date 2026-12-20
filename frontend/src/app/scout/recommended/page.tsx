import type { Metadata } from 'next';
import { Recommendations } from '@/components/scout/Recommendations';

export const metadata: Metadata = { title: 'Recommended athletes' };

export default function Page() {
  return <Recommendations />;
}
