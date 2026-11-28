'use client';

import { useEffect, useState } from 'react';
import { getMyAthleteProfiles } from './api';
import { useSession } from './session';
import type { ChildOption } from './types';

/**
 * The signed-in parent's or guardian's own athlete profiles, as picker options.
 * Empty when signed out or for accounts that manage no athletes; null while loading.
 */
export function useMyAthleteOptions(): ChildOption[] | null {
  const { accessToken, ready } = useSession();
  const [options, setOptions] = useState<ChildOption[] | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!accessToken) {
      setOptions([]);
      return;
    }
    let active = true;
    getMyAthleteProfiles(accessToken)
      .then((profiles) => {
        if (active) {
          setOptions(profiles.map((p) => ({ id: p.slug, name: `${p.firstName} ${p.lastName}`, age: p.age })));
        }
      })
      .catch(() => {
        if (active) setOptions([]);
      });
    return () => {
      active = false;
    };
  }, [accessToken, ready]);

  return options;
}
