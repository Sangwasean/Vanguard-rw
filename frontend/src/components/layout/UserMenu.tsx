'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react';
import { apiRole, ROLE_LABEL, useSession } from '@/lib/session';
import { Avatar } from '@/components/ui/Avatar';

/** The avatar button in the top bar, opening the account menu. */
export function UserMenu() {
  const { user, apiUser, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user || !apiUser) return null;
  const role = apiRole(apiUser);

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.name}`}
        className="flex min-h-11 items-center gap-1.5 rounded-full p-0.5 pr-1.5 hover:bg-white"
      >
        <Avatar name={user.name} src={user.avatarUrl} size="nav" tint="bg-gradient-to-br from-pitch to-pitch-dark text-white" />
        <ChevronDown className="hidden size-4 text-mute sm:block" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-40 w-64 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-lift">
          <div className="flex items-start gap-3 px-3 py-2.5">
            <Avatar name={user.name} src={user.avatarUrl} size="md" tint="bg-gradient-to-br from-pitch to-pitch-dark text-white" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-sm text-mute">{apiUser.email}</p>
              {role && <p className="mt-1.5 inline-flex rounded-full bg-pitch-soft px-2 py-0.5 text-xs font-semibold text-pitch-dark">{ROLE_LABEL[role]}</p>}
            </div>
          </div>
          <div className="my-1 border-t border-line/70" />
          <Link role="menuitem" href="/dashboard" onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm hover:bg-chalk">
            <UserRound className="size-4 text-mute" aria-hidden="true" />
            Dashboard
          </Link>
          <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm hover:bg-chalk">
            <Settings className="size-4 text-mute" aria-hidden="true" />
            Account settings
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={() => void signOut()}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-danger hover:bg-red-50"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
