'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useNotifications } from '@/lib/notifications-context';

export function NotificationBell() {
  const { unreadCount, ready, signedIn } = useNotifications();
  if (!signedIn) return null;
  const count = ready ? unreadCount : 0;
  return (
    <Link
      href="/notifications"
      aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
      className="relative flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-pitch-soft"
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-danger px-1 text-center text-[11px] font-bold leading-[18px] text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}