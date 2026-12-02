'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from './session';
import {
  dismissNotification, getNotificationPreferences, listNotifications, markAllNotificationsRead,
  markNotificationRead, updateNotificationPreference,
} from './api-account';
import type { NotifCategory, Notification, Prefs } from './notifications';
import { getConversations } from './api-messaging';

interface Value {
  items: Notification[];
  unreadCount: number;
  unreadMessageCount: number;
  /** False until the first load finishes, and always false when signed out. */
  ready: boolean;
  signedIn: boolean;
  error: string;
  prefs: Prefs | null;
  prefsError: string;
  markRead: (id: string) => void;
  markAllRead: () => void;
  remove: (id: string) => void;
  setEmailPref: (category: NotifCategory, email: boolean) => void;
  refresh: () => void;
}

const Ctx = createContext<Value | null>(null);
const POLL_MS = 30_000;
const MESSAGE_POLL_MS = 10_000;

/**
 * Notifications for the signed-in account, loaded from the API and refreshed every 30 seconds while the tab is
 * visible. Nothing is stored on the device. Signed-out visitors get an empty list.
 */
export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, ready: sessionReady } = useSession();
  const [items, setItems] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [prefsError, setPrefsError] = useState('');
  const [tick, setTick] = useState(0);

  // Forget everything as soon as the account changes or signs out.
  const [tokenShown, setTokenShown] = useState(accessToken);
  if (tokenShown !== accessToken) {
    setTokenShown(accessToken);
    setItems([]);
    setUnreadCount(0);
    setUnreadMessageCount(0);
    setLoadedFor(null);
    setPrefs(null);
    setError('');
  }

  useEffect(() => {
    if (!sessionReady || !accessToken) return;
    let active = true;
    const load = () => {
      if (document.visibilityState !== 'visible') return;
      listNotifications(accessToken)
        .then((page) => {
          if (!active) return;
          setItems(page.data);
          setUnreadCount(page.meta.unread_count);
          setLoadedFor(accessToken);
          setError('');
        })
        .catch((cause) => {
          if (!active) return;
          setLoadedFor(accessToken);
          setError(cause instanceof Error ? cause.message : 'Could not load notifications.');
        });
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [sessionReady, accessToken, tick]);

  useEffect(() => {
    if (!sessionReady || !accessToken) return;
    let active = true;
    const loadMessageCount = () => {
      if (document.visibilityState !== 'visible') return;
      getConversations(accessToken)
        .then((conversations) => {
          if (active) setUnreadMessageCount(conversations.reduce((count, conversation) => count + conversation.unread, 0));
        })
        .catch(() => { /* Keep the last known badge while the API is unavailable. */ });
    };
    loadMessageCount();
    const timer = window.setInterval(loadMessageCount, MESSAGE_POLL_MS);
    document.addEventListener('visibilitychange', loadMessageCount);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', loadMessageCount);
    };
  }, [sessionReady, accessToken]);

  useEffect(() => {
    if (!sessionReady || !accessToken) return;
    let active = true;
    getNotificationPreferences(accessToken)
      .then((saved) => { if (active) setPrefs(saved); })
      .catch(() => { if (active) setPrefsError('Could not load your email choices.'); });
    return () => { active = false; };
  }, [sessionReady, accessToken]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  const markRead = useCallback((id: string) => {
    if (!accessToken) return;
    const target = items.find((n) => n.id === id);
    if (!target || target.readAt) return;
    setItems((list) => list.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadCount((count) => Math.max(0, count - 1));
    markNotificationRead(accessToken, id).catch(refresh);
  }, [accessToken, items, refresh]);

  const markAllRead = useCallback(() => {
    if (!accessToken) return;
    const now = new Date().toISOString();
    setItems((list) => list.map((n) => (n.readAt ? n : { ...n, readAt: now })));
    setUnreadCount(0);
    markAllNotificationsRead(accessToken).catch(refresh);
  }, [accessToken, refresh]);

  const remove = useCallback((id: string) => {
    if (!accessToken) return;
    const target = items.find((n) => n.id === id);
    setItems((list) => list.filter((n) => n.id !== id));
    if (target && !target.readAt) setUnreadCount((count) => Math.max(0, count - 1));
    dismissNotification(accessToken, id).catch(refresh);
  }, [accessToken, items, refresh]);

  const setEmailPref = useCallback((category: NotifCategory, email: boolean) => {
    if (!accessToken || !prefs) return;
    const previous = prefs;
    setPrefs({ ...prefs, [category]: { email } });
    setPrefsError('');
    updateNotificationPreference(accessToken, category, email)
      .then(setPrefs)
      .catch(() => {
        setPrefs(previous);
        setPrefsError('Could not save that choice. Try again.');
      });
  }, [accessToken, prefs]);

  const signedIn = Boolean(accessToken);
  const ready = signedIn && loadedFor === accessToken;

  const value = useMemo(() => ({
    items, unreadCount, unreadMessageCount, ready, signedIn, error, prefs, prefsError, markRead, markAllRead, remove, setEmailPref, refresh,
  }), [items, unreadCount, unreadMessageCount, ready, signedIn, error, prefs, prefsError, markRead, markAllRead, remove, setEmailPref, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotifications(): Value {
  const value = useContext(Ctx);
  if (!value) throw new Error('useNotifications must be used inside <NotificationsProvider>');
  return value;
}
