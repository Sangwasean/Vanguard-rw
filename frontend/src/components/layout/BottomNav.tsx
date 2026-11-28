'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Home, MessageCircle, Newspaper, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/events', label: 'Events', icon: CalendarDays },
  { href: '/scout', label: 'Discover', icon: Search },
  { href: '/feed', label: 'Feed', icon: Newspaper },
  { href: '/inbox', label: 'Messages', icon: MessageCircle },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white md:hidden">
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn('flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium', active ? 'text-pitch-dark' : 'text-mute')}
              >
                <Icon className={cn('h-5 w-5', active && 'stroke-[2.5]')} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
