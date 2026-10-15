'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type RoleKey = 'GUARDIAN' | 'SCOUT' | 'ORG_ADMIN' | 'EVENT_ORGANIZER' | 'SUPER_ADMIN';

export const ROLE_LABEL: Record<RoleKey, string> = {
  GUARDIAN: 'Parent or guardian',
  SCOUT: 'Scout or coach',
  ORG_ADMIN: 'Academy or club',
  EVENT_ORGANIZER: 'Event organiser',
  SUPER_ADMIN: 'Platform admin',
};

export interface DemoUser { id: string; name: string; role: RoleKey; org?: string }

/** Fictional demo accounts. Replace with the real signed-in user (Supabase session) later. */
export const DEMO_USERS: Record<RoleKey, DemoUser> = {
  GUARDIAN: { id: 'u-marie', name: 'Marie Uwase', role: 'GUARDIAN' },
  SCOUT: { id: 'u-patrick', name: 'Patrick Habyarimana', role: 'SCOUT', org: 'Remera Football Academy' },
  ORG_ADMIN: { id: 'u-claudine', name: 'Claudine Mutesi', role: 'ORG_ADMIN', org: 'Kicukiro Aquatics' },
  EVENT_ORGANIZER: { id: 'u-eric', name: 'Eric Ndayisaba', role: 'EVENT_ORGANIZER', org: 'Lake Kivu Youth Sports Association' },
  SUPER_ADMIN: { id: 'u-admin', name: 'Impano Admin', role: 'SUPER_ADMIN' },
};

interface SessionValue {
  user: DemoUser;
  setRole: (r: RoleKey) => void;
  /** False until the saved role has been read, so pages avoid flashing the wrong view. */
  ready: boolean;
}

const KEY = 'impano:demo-role';
const Ctx = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<RoleKey>('GUARDIAN');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY) as RoleKey | null;
      if (saved && saved in DEMO_USERS) setRoleState(saved);
    } catch { /* storage unavailable */ }
    setReady(true);
  }, []);

  const setRole = useCallback((r: RoleKey) => {
    setRoleState(r);
    try { localStorage.setItem(KEY, r); } catch { /* ignore */ }
  }, []);

  const value = useMemo(() => ({ user: DEMO_USERS[role], setRole, ready }), [role, setRole, ready]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside <SessionProvider>');
  return v;
}
