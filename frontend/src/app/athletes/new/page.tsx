import type { Metadata } from 'next';
import { ProfileWizard } from '@/components/wizard/ProfileWizard';

export const metadata: Metadata = { title: 'Create an athlete profile' };

export default function NewAthletePage() {
  return <ProfileWizard />;
}
