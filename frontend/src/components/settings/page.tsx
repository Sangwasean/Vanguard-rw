import type { Metadata } from 'next';
import { getMyChildren } from '@/lib/api';
import { SettingsView } from '@/components/settings/SettingsView';

export const metadata: Metadata = { title: 'Settings and privacy' };

export default async function SettingsPage() {
  return (
    <div className="container-page py-6 pb-10">
      <SettingsView kids={await getMyChildren()} />
    </div>
  );
}