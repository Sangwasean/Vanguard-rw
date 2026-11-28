'use client';

import { useMyAthleteOptions } from '@/lib/use-my-athletes';
import { SettingsView } from './SettingsView';

/** Feeds the settings screens the signed-in guardian's real athletes. */
export function SettingsWithAthletes() {
  const kids = useMyAthleteOptions();
  return <SettingsView kids={kids ?? []} />;
}
