'use client';

import { useEffect, useState } from 'react';
import { getMyAthleteProfiles } from './api';
import { useSession } from './session';
import type { ChildOption } from './types';

const NO_OPTIONS: ChildOption[] = [];

/**
 * The signed-in parent's or guardian's own athlete profiles, as picker options.
 * Empty when signed out or for accounts that manage no athletes; null while loading.
 */
export function useMyAthleteOptions(): ChildOption[] | null {
  const { accessToken, ready } = useSession();
  /** Options are remembered with the token they were loaded for, so another account never sees them. */
  const [loaded, setLoaded] = useState<{ token: string; options: ChildOption[] } | null>(null);

  useEffect(() => {
    if (!ready || !accessToken) return;
    let active = true;
    getMyAthleteProfiles(accessToken)
      .then((profiles) => {
        if (active) {
          setLoaded({ token: accessToken, options: profiles.map((p) => ({ id: p.slug, name: `${p.firstName} ${p.lastName}`, age: p.age })) });
        }
      })
      .catch(() => {
        if (active) setLoaded({ token: accessToken, options: NO_OPTIONS });
      });
    return () => {
      active = false;
    };
  }, [accessToken, ready]);

  if (!ready) return null;
  if (!accessToken) return NO_OPTIONS;
  return loaded?.token === accessToken ? loaded.options : null;
}
