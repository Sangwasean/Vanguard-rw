import type { Metadata } from 'next';
import { SettingsWithAthletes } from '@/components/settings/SettingsWithAthletes';

export const metadata: Metadata = { title: 'Settings and privacy' };

export default function SettingsPage() {
  return (
    <div className="container-page py-6 pb-10">
      <SettingsWithAthletes />
    </div>
  );
}
