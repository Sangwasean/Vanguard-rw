'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession, type RoleKey } from './session';
import {
  DEFAULT_PREFS, EMPTY_STORED, demoNotification, seedNotifications,
  type Channel, type NotifCategory, type Notification, type Prefs, type Stored,
} from './notifications';

interface Value {
  items: Notification[];
  unreadCount: number;
  ready: boolean;
  prefs: Prefs;
  markRead: (id: string) => void;
  markAllRead: () => void;
  remove: (id: string) => void;
  setPref: (c: NotifCategory, ch: Channel, on: boolean) => void;
  /** Demo only: simulates a notification arriving in real time. */
  addDemo: () => void;
}

const Ctx = createContext<Value | null>(null);
const storeKey = (r: RoleKey) => `vanguard:notif:${r}`;
const PREFS_KEY = 'vanguard:notif-prefs';

/**
 * Keeps notification state per role. In production, replace the seed with
 * GET /notifications and subscribe to a Supabase Realtime channel for live updates.
 */
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: sessionReady } = useSession();
  const [seed, setSeed] = useState<Notification[]>([]);
  const [stored, setStored] = useState<Stored>(EMPTY_STORED);
  const [loadedRole, setLoadedRole] = useState<RoleKey | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  // Load this role's notifications whenever the role changes
  useEffect(() => {
    if (!sessionReady) return;
    setSeed(seedNotifications(user.role, Date.now()));
    let data = EMPTY_STORED;
    try {
      const raw = localStorage.getItem(storeKey(user.role));
      if (raw) data = { ...EMPTY_STORED, ...JSON.parse(raw) };
    } catch { /* ignore */ }
    setStored(data);
    setLoadedRole(user.role);
  }, [user.role, sessionReady]);

  // Save only after the matching role has loaded, so one role never overwrites another's data
  useEffect(() => {
    if (loadedRole !== user.role) return;
    try { localStorage.setItem(storeKey(user.role), JSON.stringify(stored)); } catch { /* ignore */ }
  }, [stored, loadedRole, user.role]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
    } catch { /* ignore */ }
    setPrefsLoaded(true);
  }, []);

  useEffect(() => {
    if (!prefsLoaded) return;
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  }, [prefs, prefsLoaded]);

  const ready = loadedRole === user.role;

  const items = useMemo(() => {
    if (!ready) return [];
    return [...stored.extra, ...seed]
      .filter((n) => !stored.removed.includes(n.id))
      .map((n) => ({ ...n, readAt: stored.read[n.id] ?? n.readAt }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [ready, seed, stored]);

  const unreadCount = items.filter((n) => !n.readAt).length;

  const markRead = useCallback((id: string) => {
    setStored((s) => (s.read[id] ? s : { ...s, read: { ...s.read, [id]: new Date().toISOString() } })); // PATCH /notifications/:id/read
  }, []);

  const markAllRead = useCallback(() => {
    setStored((s) => {
      const now = new Date().toISOString();
      const read = { ...s.read };
      for (const n of [...s.extra, ...seed]) if (!read[n.id] && !n.readAt) read[n.id] = now;
      return { ...s, read };
    }); // POST /notifications/read-all
  }, [seed]);

  const remove = useCallback((id: string) => {
    setStored((s) => ({ ...s, removed: [...s.removed, id] })); // DELETE /notifications/:id
  }, []);

  const setPref = useCallback((c: NotifCategory, ch: Channel, on: boolean) => {
    setPrefs((p) => ({ ...p, [c]: { ...p[c], [ch]: on } })); // PUT /me/notification-preferences
  }, []);

  const addDemo = useCallback(() => {
    setStored((s) => ({ ...s, extra: [demoNotification(user.role, s.extra.length), ...s.extra] }));
  }, [user.role]);

  const value = useMemo(
    () => ({ items, unreadCount, ready, prefs, markRead, markAllRead, remove, setPref, addDemo }),
    [items, unreadCount, ready, prefs, markRead, markAllRead, remove, setPref, addDemo]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useNotifications must be used inside <NotificationsProvider>');
  return v;
}