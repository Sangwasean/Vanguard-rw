'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { ACCESS_TOKEN_KEY, getCurrentUser, logout as revokeToken, type AuthUser } from '@/lib/auth';

export type RoleKey = 'GUARDIAN' | 'ATHLETE' | 'SCOUT' | 'COACH' | 'ORG_ADMIN' | 'REGISTRAR' | 'EVENT_ORGANIZER' | 'SUPER_ADMIN';

/** Roles that own athlete profiles (mirrors Role::profileOwners on the backend). */
export const PROFILE_OWNER_ROLES: RoleKey[] = ['GUARDIAN', 'ATHLETE'];

export const ROLE_LABEL: Record<RoleKey, string> = {
  GUARDIAN: 'Parent or guardian',
  ATHLETE: 'Athlete',
  SCOUT: 'Scout',
  COACH: 'Coach',
  ORG_ADMIN: 'Academy or club',
  REGISTRAR: 'Registrar',
  EVENT_ORGANIZER: 'Event organiser',
  SUPER_ADMIN: 'Platform admin',
};

/** Roles the API lets search athletes and open portfolios (mirrors Role::talentViewers on the backend). */
export const TALENT_VIEWER_ROLES: RoleKey[] = ['SCOUT', 'COACH', 'ORG_ADMIN', 'SUPER_ADMIN'];

/** The role the API actually granted, or null when the account has not finished onboarding. */
export function apiRole(apiUser: AuthUser | null): RoleKey | null {
  const normalized = apiUser?.account_type?.toUpperCase();
  return normalized && normalized in ROLE_LABEL ? (normalized as RoleKey) : null;
}

/**
 * Whether the API will let this account search and open athlete portfolios. Scouts must be approved first, and
 * coaches must be on a club's staff.
 */
export function canViewTalent(apiUser: AuthUser | null): boolean {
  const role = apiRole(apiUser);
  if (role === 'SCOUT') return apiUser?.scout_status === 'approved';
  if (role === 'COACH') return apiUser?.coach_linked === true;
  if (role === 'ORG_ADMIN') return apiUser?.organization_verified === true;
  return role !== null && TALENT_VIEWER_ROLES.includes(role);
}

/** Registrars can search and open published athlete portfolios, without scout contact privileges. */
export function canSearchAthletes(apiUser: AuthUser | null): boolean {
  return apiRole(apiUser) === 'REGISTRAR' || canViewTalent(apiUser);
}

/** The signed-in account in display form. `role` is null until onboarding gives the account one. */
export interface SessionUser { id: string; name: string; role: RoleKey | null }

interface SessionValue {
  /** Null when nobody is signed in. */
  user: SessionUser | null;
  apiUser: AuthUser | null;
  authenticated: boolean;
  accessToken: string | null;
  setAccessToken: (token: string) => Promise<AuthUser>;
  updateApiUser: (profile: AuthUser) => void;
  clearSession: () => void;
  signOut: (allDevices?: boolean) => Promise<void>;
  ready: boolean;
}

const Ctx = createContext<SessionValue | null>(null);

function userFromApi(apiUser: AuthUser): SessionUser {
  const name = [apiUser.first_name, apiUser.last_name].filter(Boolean).join(' ')
    || apiUser.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  return { id: String(apiUser.id), name: name || apiUser.email, role: apiRole(apiUser) };
}

const subscribeToNothing = () => () => {};

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null; // storage unavailable
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [apiUser, setApiUser] = useState<AuthUser | null>(null);
  // False on the server and while hydrating, so the first client render matches the server HTML.
  const hydrated = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  // True while a token saved on this device is being checked against the API.
  const [restoring, setRestoring] = useState(() => typeof window !== 'undefined' && readStoredToken() !== null);
  const ready = hydrated && !restoring;

  const clearSession = useCallback(() => {
    setAccessTokenState(null);
    setApiUser(null);
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      // Cached passes and gate lists hold children's names and pass codes, so they must not outlive the session on a
      // shared phone. Offline check-ins (vanguard:checkins:*) hold only ids and times and may not be synced yet, so keep them.
      Object.keys(localStorage)
        .filter((key) => key.startsWith('vanguard:passes:') || key.startsWith('vanguard:attendees:'))
        .forEach((key) => localStorage.removeItem(key));
    } catch { /* storage unavailable */ }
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
      // Clean up the role switcher used by the old demo mode.
      localStorage.removeItem('vanguard:demo-role');
    } catch { /* storage unavailable */ }
    const token = readStoredToken();
    if (!token) return;
    getCurrentUser(token)
      .then((profile) => {
        setAccessTokenState(token);
        setApiUser(profile);
      })
      .catch(() => {
        try { localStorage.removeItem(ACCESS_TOKEN_KEY); } catch { /* storage unavailable */ }
      })
      .finally(() => setRestoring(false));
  }, []);

  const user = useMemo(() => (apiUser ? userFromApi(apiUser) : null), [apiUser]);
  const value = useMemo(() => ({
    user, apiUser, authenticated: Boolean(apiUser), accessToken, setAccessToken, updateApiUser: setApiUser, clearSession, signOut, ready,
  }), [user, apiUser, accessToken, setAccessToken, clearSession, signOut, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(Ctx);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
