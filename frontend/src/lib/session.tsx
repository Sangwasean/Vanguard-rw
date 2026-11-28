'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ACCESS_TOKEN_KEY, getCurrentUser, logout as revokeToken, type AuthUser } from '@/lib/auth';

export type RoleKey = 'GUARDIAN' | 'SCOUT' | 'ORG_ADMIN' | 'EVENT_ORGANIZER' | 'SUPER_ADMIN';

export const ROLE_LABEL: Record<RoleKey, string> = {
  GUARDIAN: 'Parent or guardian',
  SCOUT: 'Scout or coach',
  ORG_ADMIN: 'Academy or club',
  EVENT_ORGANIZER: 'Event organiser',
  SUPER_ADMIN: 'Platform admin',
};

export interface DemoUser { id: string; name: string; role: RoleKey; org?: string }

/** Fictional demo accounts used while no API account is signed in. */
export const DEMO_USERS: Record<RoleKey, DemoUser> = {
  GUARDIAN: { id: 'u-marie', name: 'Marie Uwase', role: 'GUARDIAN' },
  SCOUT: { id: 'u-patrick', name: 'Patrick Habyarimana', role: 'SCOUT', org: 'Remera Football Academy' },
  ORG_ADMIN: { id: 'u-claudine', name: 'Claudine Mutesi', role: 'ORG_ADMIN', org: 'Kicukiro Aquatics' },
  EVENT_ORGANIZER: { id: 'u-eric', name: 'Eric Ndayisaba', role: 'EVENT_ORGANIZER', org: 'Lake Kivu Youth Sports Association' },
  SUPER_ADMIN: { id: 'u-admin', name: 'Vanguard Admin', role: 'SUPER_ADMIN' },
};

interface SessionValue {
  user: DemoUser;
  apiUser: AuthUser | null;
  authenticated: boolean;
  accessToken: string | null;
  setRole: (role: RoleKey) => void;
  setAccessToken: (token: string) => Promise<AuthUser>;
  updateApiUser: (profile: AuthUser) => void;
  clearSession: () => void;
  signOut: (allDevices?: boolean) => Promise<void>;
  ready: boolean;
}

const ROLE_KEY = 'vanguard:demo-role';
const Ctx = createContext<SessionValue | null>(null);

function roleFromAccountType(accountType: string | null): RoleKey {
  const normalized = accountType?.toUpperCase();
  if (normalized && normalized in ROLE_LABEL) return normalized as RoleKey;
  return 'GUARDIAN';
}

function userFromApi(apiUser: AuthUser): DemoUser {
  const name = [apiUser.first_name, apiUser.last_name].filter(Boolean).join(' ')
    || apiUser.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  return { id: String(apiUser.id), name: name || apiUser.email, role: roleFromAccountType(apiUser.account_type) };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [demoRole, setDemoRole] = useState<RoleKey>('GUARDIAN');
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [apiUser, setApiUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  const clearSession = useCallback(() => {
    setAccessTokenState(null);
    setApiUser(null);
    try { localStorage.removeItem(ACCESS_TOKEN_KEY); } catch { /* storage unavailable */ }
  }, []);

  const setAccessToken = useCallback(async (token: string) => {
    const profile = await getCurrentUser(token);
    try { localStorage.setItem(ACCESS_TOKEN_KEY, token); } catch { /* session lasts until this tab closes */ }
    setAccessTokenState(token);
    setApiUser(profile);
    return profile;
  }, []);

  const signOut = useCallback(async (allDevices = false) => {
    const token = accessToken;
    clearSession();
    if (token) {
      try { await revokeToken(token, allDevices); } catch { /* local sign-out still succeeds */ }
    }
    router.push('/login');
  }, [accessToken, clearSession, router]);

  useEffect(() => {
    try {
      const savedRole = localStorage.getItem(ROLE_KEY) as RoleKey | null;
      if (savedRole && savedRole in DEMO_USERS) setDemoRole(savedRole);
      const token = localStorage.getItem(ACCESS_TOKEN_KEY);
      if (token) {
        setAccessTokenState(token);
        getCurrentUser(token)
          .then(setApiUser)
          .catch(() => {
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            setAccessTokenState(null);
          })
          .finally(() => setReady(true));
        return;
      }
    } catch { /* storage unavailable */ }
    setReady(true);
  }, []);

  const setRole = useCallback((role: RoleKey) => {
    if (apiUser) return;
    setDemoRole(role);
    try { localStorage.setItem(ROLE_KEY, role); } catch { /* ignore */ }
  }, [apiUser]);

  const user = useMemo(() => apiUser ? userFromApi(apiUser) : DEMO_USERS[demoRole], [apiUser, demoRole]);
  const value = useMemo(() => ({
    user, apiUser, authenticated: Boolean(apiUser), accessToken, setRole, setAccessToken, updateApiUser: setApiUser, clearSession, signOut, ready,
  }), [user, apiUser, accessToken, setRole, setAccessToken, clearSession, signOut, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(Ctx);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
