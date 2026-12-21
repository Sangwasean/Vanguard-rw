'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from '@/lib/session';
import { AlarmClock, AlertTriangle, BadgeCheck, Bell, CalendarCheck, CalendarPlus, Check, Clapperboard, ClipboardCheck, ClipboardPen, MessageCircle, NotebookPen, Search, ShieldAlert, ShieldCheck, Sparkles, Target, Ticket, UserCheck, UserPlus, UserX, Users, X, type LucideIcon } from 'lucide-react';
import { CATEGORY_LABEL, KIND_CATEGORY, dayKey, timeAgo, type NotifCategory, type NotifKind, type Notification } from '@/lib/notifications';
import { useNotifications } from '@/lib/notifications-context';
import { buttonClass } from '@/lib/ui';
import { cn, formatDate } from '@/lib/utils';
import { PreferencesPanel } from './PreferencesPanel';
import { PageHeader } from '@/components/layout/PageHeader';

const ICONS: Record<NotifKind, LucideIcon> = {
  CONTACT_REQUEST: UserCheck, REQUEST_APPROVED: UserCheck, REQUEST_DENIED: UserX, TRIAL_INVITE: CalendarPlus, TRIAL_RESPONSE: CalendarCheck,
  ROSTER_INVITE: UserPlus, ROSTER_REQUEST: UserPlus, ROSTER_CONFIRM: Users, ROSTER_DECLINED: UserX,
  REGISTRATION_CONFIRMED: Ticket, REGISTRATION_NEW: Users, EVENT_FULL: Ticket,
  NEW_MESSAGE: MessageCircle,
  MILESTONE_MENTION: NotebookPen,
  VERIFICATION_APPROVED: BadgeCheck, VERIFICATION_REJECTED: ShieldAlert, SCOUT_APPROVED: BadgeCheck, SCOUT_REJECTED: ShieldAlert,
  ID_QUEUE: ShieldCheck, SCOUT_APPROVAL: AlertTriangle,
  ATHLETE_CLAIM: ShieldCheck,
  COACH_APPOINTED: ClipboardPen,
  COACH_NOTE: NotebookPen,
  COACH_REQUEST: UserPlus,
  COACH_REQUEST_DECLINED: UserX,
  RECRUITMENT_FOLLOW_UP: AlarmClock,
  PLAYER_EVALUATED: ClipboardCheck,
  SPOTLIGHT_APPROVAL: Sparkles,
  SPOTLIGHT_PUBLISHED: Sparkles,
  DEVELOPMENT_PLAN: Target,
  HIGHLIGHT_APPROVAL: Clapperboard,
  SAVED_SEARCH_MATCHES: Search,
};

function Item({ n, now }: { n: Notification; now: number }) {
  const { markRead, remove } = useNotifications();
  const Icon = ICONS[n.kind] ?? Bell;
  const unread = !n.readAt;

  return (
    <li className={cn('flex gap-3 rounded-xl border p-3', unread ? 'border-pitch/40 bg-pitch-soft' : 'border-line bg-white')}>
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', unread ? 'bg-pitch text-white' : 'bg-chalk text-mute')} aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">
          {unread && <span className="sr-only">Unread: </span>}
          {n.href ? <Link href={n.href} onClick={() => markRead(n.id)} className="hover:underline">{n.title}</Link> : n.title}
        </p>
        <p className="mt-0.5 text-sm text-mute">{n.body}</p>
        <p className="mt-1 text-xs text-mute"><time dateTime={n.createdAt}>{timeAgo(n.createdAt, now)}</time></p>
        <div className="mt-2 flex flex-wrap gap-2">
          {n.href && <Link href={n.href} onClick={() => markRead(n.id)} className={buttonClass(unread ? 'primary' : 'outline', 'sm')}>Open</Link>}
          {unread && <button type="button" onClick={() => markRead(n.id)} className={buttonClass('ghost', 'sm')}><Check className="h-4 w-4" aria-hidden="true" />Mark as read</button>}
          <button type="button" onClick={() => remove(n.id)} className={buttonClass('ghost', 'sm')} aria-label={`Dismiss: ${n.title}`}><X className="h-4 w-4" aria-hidden="true" />Dismiss</button>
        </div>
      </div>
      {unread && <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-pitch" />}
    </li>
  );
}

export function NotificationsCentre() {
  const { ready: sessionReady } = useSession();
  const { items, unreadCount, ready, signedIn, error, markAllRead, refresh } = useNotifications();
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [cat, setCat] = useState<NotifCategory | 'all'>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const visible = useMemo(
    () => items.filter((n) => (tab === 'all' || !n.readAt) && (cat === 'all' || KIND_CATEGORY[n.kind] === cat)),
    [items, tab, cat]
  );

  const groups = useMemo(() => {
    const today = dayKey(new Date(now).toISOString());
    const yesterday = dayKey(new Date(now - 86400000).toISOString());
    const out: { key: string; label: string; list: Notification[] }[] = [];
    for (const n of visible) {
      const key = dayKey(n.createdAt);
      let g = out.find((x) => x.key === key);
      if (!g) {
        g = { key, label: key === today ? 'Today' : key === yesterday ? 'Yesterday' : formatDate(n.createdAt), list: [] };
        out.push(g);
      }
      g.list.push(n);
    }
    return out;
  }, [visible, now]);

  if (sessionReady && !signedIn) {
    return (
      <div className="panel mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-extrabold">Sign in to see your notifications</h1>
        <p className="mt-2 text-sm text-mute">Requests, approvals, registrations and messages for your account show up here.</p>
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-5')}>Sign in</Link>
      </div>
    );
  }

  if (!ready) {
    return <div aria-busy="true" className="space-y-3"><div className="h-9 w-56 animate-pulse rounded bg-line" /><div className="h-24 animate-pulse rounded-xl bg-line" /><div className="h-24 animate-pulse rounded-xl bg-line" /></div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        icon={Bell}
        title="Notifications"
        className="mb-0"
        description={<span role="status" aria-live="polite">{unreadCount === 0 ? 'You are all caught up.' : `${unreadCount} unread`}</span>}
        actions={
          <button type="button" onClick={markAllRead} disabled={unreadCount === 0} className={buttonClass('outline', 'md')}>
            <Check className="h-4 w-4" aria-hidden="true" />Mark all as read
          </button>
        }
      />

      <div className="space-y-3">
        <div className="flex gap-1" role="group" aria-label="Show">
          {(['all', 'unread'] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={cn('min-h-[44px] rounded-lg px-4 text-sm font-semibold ring-1', tab === t ? 'bg-ink text-white ring-ink' : 'bg-white ring-line')}>
              {t === 'all' ? 'All' : `Unread${unreadCount ? ` (${unreadCount})` : ''}`}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
          {(['all', ...Object.keys(CATEGORY_LABEL)] as (NotifCategory | 'all')[]).map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cn('min-h-[36px] rounded-full px-3 text-xs font-medium ring-1', cat === c ? 'bg-pitch text-white ring-pitch' : 'bg-white ring-line')}>
              {c === 'all' ? 'All types' : CATEGORY_LABEL[c].title}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-danger">
          <span>{error}</span>
          <button type="button" onClick={refresh} className={buttonClass('outline', 'sm')}>Try again</button>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="panel p-8 text-center">
          <Bell className="mx-auto h-8 w-8 text-mute" aria-hidden="true" />
          <p className="mt-2 font-semibold">{tab === 'unread' ? 'Nothing unread' : 'No notifications yet'}</p>
          <p className="mt-1 text-sm text-mute">New requests, reminders and messages will show up here.</p>
        </div>
      ) : (
        groups.map((g, i) => (
          <section key={g.key} aria-labelledby={`g-${i}`}>
            <h2 id={`g-${i}`} className="mb-2 text-sm font-semibold uppercase tracking-wide text-mute">{g.label}</h2>
            <ul className="space-y-2">{g.list.map((n) => <Item key={n.id} n={n} now={now} />)}</ul>
          </section>
        ))
      )}

      <PreferencesPanel />
    </div>
  );
}
