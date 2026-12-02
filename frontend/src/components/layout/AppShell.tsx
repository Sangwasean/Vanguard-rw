'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LifeBuoy, Menu, PanelLeftClose, PanelLeftOpen, Settings, X } from 'lucide-react';
import { useSession } from '@/lib/session';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { useNotifications } from '@/lib/notifications-context';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { isActive, navigationFor, type NavGroup } from './navigation';
import { GlobalSearch } from './GlobalSearch';
import { UserMenu } from './UserMenu';

const COLLAPSED_KEY = 'vanguard:sidebar-collapsed';

const subscribeToNothing = () => () => {};
function readStoredCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false; // storage unavailable: keep the sidebar open
  }
}
const expandedOnServer = () => false;

/**
 * The signed-in application frame: a collapsible sidebar on desktop, a slide-in drawer on phones,
 * and a top bar with search, help, notifications and the account menu.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { apiUser, ready } = useSession();
  const { unreadMessageCount } = useNotifications();
  const storedCollapsed = useSyncExternalStore(subscribeToNothing, readStoredCollapsed, expandedOnServer);
  const [toggledCollapsed, setToggledCollapsed] = useState<boolean | null>(null);
  const collapsed = toggledCollapsed ?? storedCollapsed;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const groups = navigationFor(apiUser);

  // Navigating closes the phone drawer.
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (drawerPath !== pathname) {
    setDrawerPath(pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', close);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', close);
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  function toggleCollapsed() {
    const next = !collapsed;
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
    } catch { /* storage unavailable */ }
    setToggledCollapsed(next);
  }

  return (
    <div className="min-h-dvh bg-canvas" style={{ '--sidebar-w': collapsed ? '76px' : '16rem' } as React.CSSProperties}>
      <aside
        aria-label="Sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line/70 bg-white transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        <SidebarContents groups={groups} pathname={pathname} collapsed={collapsed} showSettings={Boolean(apiUser)} unreadMessageCount={unreadMessageCount} />
        <div className="border-t border-line/70 p-3">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            className={cn('flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-mute hover:bg-chalk hover:text-ink', collapsed && 'justify-center px-0')}
          >
            {collapsed ? <PanelLeftOpen className="size-5" aria-hidden="true" /> : <PanelLeftClose className="size-5" aria-hidden="true" />}
            <span className={cn(collapsed && 'sr-only')}>{collapsed ? 'Expand sidebar' : 'Collapse'}</span>
          </button>
        </div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-white shadow-lift">
            <div className="flex justify-end p-2">
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="flex size-11 items-center justify-center rounded-xl hover:bg-chalk">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <SidebarContents groups={groups} pathname={pathname} collapsed={false} showSettings={Boolean(apiUser)} unreadMessageCount={unreadMessageCount} />
          </div>
        </div>
      )}

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[76px]' : 'lg:pl-64')}>
        <header className="sticky top-0 z-20 border-b border-line/60 bg-canvas/85 backdrop-blur supports-[backdrop-filter]:bg-canvas/70">
          <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center gap-2 px-4 sm:gap-3 md:px-6">
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu" className="flex size-11 items-center justify-center rounded-xl hover:bg-white lg:hidden">
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <Link href={apiUser ? '/dashboard' : '/'} className="flex items-center gap-2 font-display text-lg font-extrabold lg:hidden" aria-label="Vanguard home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" width={28} height={28} alt="" />
              <span className="hidden min-[400px]:inline">Vanguard</span>
            </Link>
            <div className="hidden flex-1 md:block md:max-w-xl">
              <GlobalSearch />
            </div>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <Link href="/contact" className={buttonClass('outline', 'sm', 'hidden rounded-xl border-pitch/40 text-pitch-dark sm:inline-flex')}>
                <LifeBuoy className="size-4" aria-hidden="true" />
                Help
              </Link>
              <NotificationBell />
              {ready && apiUser ? (
                <UserMenu />
              ) : ready ? (
                <>
                  <Link href="/login" className={buttonClass('ghost', 'sm')}>Sign in</Link>
                  <Link href="/register" className={buttonClass('primary', 'sm', 'hidden sm:inline-flex')}>Join</Link>
                </>
              ) : (
                <span className="size-10 animate-pulse rounded-full bg-line" aria-hidden="true" />
              )}
            </div>
          </div>
          <div className="px-4 pb-3 md:hidden">
            <GlobalSearch />
          </div>
        </header>

        <main id="main" className="pb-16">{children}</main>
      </div>
    </div>
  );
}

function SidebarContents({ groups, pathname, collapsed, showSettings, unreadMessageCount }: { groups: NavGroup[]; pathname: string; collapsed: boolean; showSettings: boolean; unreadMessageCount: number }) {
  const allHrefs = groups.flatMap((group) => group.items.map((item) => item.href));

  return (
    <>
      <div className={cn('flex h-16 shrink-0 items-center px-5', collapsed && 'justify-center px-0')}>
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight" aria-label="Vanguard home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" width={30} height={30} alt="" />
          <span className={cn(collapsed && 'sr-only')}>Vanguard</span>
        </Link>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-3">
        {groups.map((group, index) => (
          <div key={group.label ?? index} className={cn(index > 0 && 'mt-1')}>
            <ul className="space-y-1">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = isActive(pathname, href, allHrefs);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      aria-label={label === 'Messages' && unreadMessageCount > 0 ? `Messages, ${unreadMessageCount} unread` : undefined}
                      title={collapsed ? label : undefined}
                      className={cn(
                        'group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors',
                        collapsed && 'justify-center px-0',
                        active
                          ? 'bg-pitch-soft font-semibold text-pitch-dark ring-1 ring-inset ring-pitch/25'
                          : 'text-ink/80 hover:bg-chalk hover:text-ink',
                      )}
                    >
                      <Icon className={cn('size-5 shrink-0', active ? 'text-pitch' : 'text-mute group-hover:text-ink')} aria-hidden="true" />
                      <span className={cn('truncate', collapsed && 'sr-only')}>{label}</span>
                      {label === 'Messages' && unreadMessageCount > 0 && (
                        <span aria-hidden="true" className="ml-auto min-w-5 rounded-full bg-danger px-1.5 text-center text-xs font-bold leading-5 text-white">
                          {unreadMessageCount > 99 ? '99+' : unreadMessageCount}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      {showSettings && <div className={cn('px-3 pb-2', collapsed && 'px-2')}>
        <Link
          href="/settings"
          aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
          title={collapsed ? 'Settings' : undefined}
          className={cn(
            'flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-ink/80 hover:bg-chalk',
            collapsed && 'justify-center px-0',
            pathname.startsWith('/settings') && 'bg-pitch-soft text-pitch-dark',
          )}
        >
          <Settings className="size-5 shrink-0 text-mute" aria-hidden="true" />
          <span className={cn(collapsed && 'sr-only')}>Settings</span>
        </Link>
      </div>}
    </>
  );
}
