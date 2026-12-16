'use client';

import Link from 'next/link';
import { Settings, ShieldCheck } from 'lucide-react';
import type { ChildOption } from '@/lib/types';
import { apiRole, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { PreferencesPanel } from '@/components/notifications/PreferencesPanel';
import { AccountSection } from './AccountSection';
import { ProfilePhotoSection } from './ProfilePhotoSection';
import { DataSection } from './DataSection';
import { PageHeader } from '@/components/layout/PageHeader';

/**
 * Account settings. Every setting here is stored by the API; nothing is kept only on this device.
 * `kids` are the guardian's own athlete profiles, with the profile slug as `id`.
 */
export function SettingsView({ kids }: { kids: ChildOption[] }) {
  const { apiUser, ready } = useSession();

  if (!ready) return <div aria-busy="true" className="space-y-3"><div className="h-9 w-48 animate-pulse rounded bg-line" /><div className="h-40 animate-pulse rounded-xl bg-line" /></div>;

  if (!apiUser) {
    return (
      <div className="panel mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-extrabold">Sign in to change your settings</h1>
        <p className="mt-2 text-sm text-mute">Your account, notification and data settings are saved to your Vanguard account.</p>
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-5')}>Sign in</Link>
      </div>
    );
  }

  const isGuardian = apiRole(apiUser) === 'GUARDIAN' || apiRole(apiUser) === 'ATHLETE';
  const links = [
    ['account', 'Account'],
    ['photo', 'Profile photo'],
    ...(isGuardian ? [['privacy', 'Privacy']] : []),
    ['notifications', 'Notifications'],
    ['data', 'Your data'],
  ];

  return (
    <div>
      <PageHeader icon={Settings} title="Settings" description="Your account, notifications and data." className="mb-0" />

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
          <ProfilePhotoSection />
          <AccountSection />
          {isGuardian && <PrivacySummary />}
          <div id="notifications" className="scroll-mt-20"><PreferencesPanel /></div>
          <DataSection kids={isGuardian ? kids : []} />
        </div>
      </div>
    </div>
  );
}

/** What other people can see of a guardian's athletes. These rules are enforced by the API and cannot be changed. */
function PrivacySummary() {
  return (
    <section id="privacy" aria-labelledby="privacy-h" className="panel scroll-mt-20 p-4">
      <h2 id="privacy-h" className="flex items-center gap-2 text-xl font-bold"><ShieldCheck className="h-5 w-5 text-pitch" aria-hidden="true" />Privacy</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
        <li>Only approved scouts, coaches and clubs can open your athletes’ published portfolios.</li>
        <li>They see the athlete’s age, district and sector, never the date of birth, cell or village.</li>
        <li>For athletes under 18 they see only the first letter of the last name.</li>
        <li>Nobody can message you or your athlete until you approve their request, and you can read every message.</li>
        <li>Club rosters list an athlete only after you accept the invite.</li>
      </ul>
    </section>
  );
}
