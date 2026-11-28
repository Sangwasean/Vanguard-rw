'use client';

import type { ChildOption } from '@/lib/types';
import Link from 'next/link';
import { useSession } from '@/lib/session';
import { PreferencesPanel } from '@/components/notifications/PreferencesPanel';
import { AccountSection } from './AccountSection';
import { PrivacySection } from './PrivacySection';
import { SafetySection } from './SafetySection';
import { DataSection } from './DataSection';

export function SettingsView({ kids }: { kids: ChildOption[] }) {
  const { user, ready, authenticated } = useSession();

  if (!ready) return <div aria-busy="true" className="space-y-3"><div className="h-9 w-48 animate-pulse rounded bg-line" /><div className="h-40 animate-pulse rounded-xl bg-line" /></div>;

  if (authenticated) {
    return (
      <div className="mx-auto max-w-2xl">
        <Link href="/dashboard" className="inline-flex min-h-11 items-center text-sm font-semibold text-pitch-dark hover:underline">Back to dashboard</Link>
        <h1 className="mb-6 mt-3 text-4xl font-extrabold">Settings</h1>
        <AccountSection />
      </div>
    );
  }

  const links = [
    ['account', 'Account'],
    ['privacy', 'Privacy'],
    ...(user.role === 'GUARDIAN' ? [['blocked', 'Blocked people']] : []),
    ['notifications', 'Notifications'],
    ['data', 'Your data'],
  ];

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Settings</h1>
      <p className="mt-1 text-sm text-mute">Changes to toggles are saved straight away.</p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[180px_1fr]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-20 lg:self-start">
          <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1">
            {links.map(([id, label]) => (
              <li key={id} className="shrink-0">
                <a href={`#${id}`} className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold ring-1 ring-line hover:bg-pitch-soft lg:ring-0">{label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          <AccountSection />
          <PrivacySection kids={kids} />
          {user.role === 'GUARDIAN' && <SafetySection />}
          <div id="notifications" className="scroll-mt-20"><PreferencesPanel /></div>
          <DataSection kids={kids} />
        </div>
      </div>
    </div>
  );
}
