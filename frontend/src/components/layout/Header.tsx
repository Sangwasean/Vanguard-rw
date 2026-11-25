'use client';

import Link from "next/link";
import { buttonClass } from "@/lib/ui";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { Settings } from "lucide-react";
import { useSession } from "@/lib/session";

const NAV = [
  { href: "/scout", label: "Discover talent" },
  { href: "/athletes/new", label: "Create profile" },
  { href: "/events", label: "Events" },
  { href: "/feed", label: "Feed" },
  { href: "/inbox", label: "Messages" },
  { href: "/orgs", label: "Academies" },
];

export function Header() {
  const { authenticated, apiUser, signOut, ready } = useSession();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-chalk/95 backdrop-blur">
      <div className="container-page flex h-14 items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-display text-xl font-extrabold text-pitch-dark"
        >
          <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden="true">
            <rect width="64" height="64" rx="14" fill="#1D6B45" />
            <circle
              cx="32"
              cy="32"
              r="13"
              fill="none"
              stroke="#fff"
              strokeWidth="4"
            />
            <path d="M32 8v48" stroke="#fff" strokeWidth="4" />
            <circle cx="32" cy="32" r="5" fill="#F5B700" />
          </svg>
          Vanguard
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-pitch-soft"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <Link
            href="/settings"
            aria-label="Settings"
            className="hidden h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-pitch-soft sm:flex"
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
          </Link>
          {!ready ? null : authenticated ? (
            <>
              <span className="hidden max-w-40 truncate text-sm text-mute lg:block">{apiUser?.email}</span>
              <button type="button" onClick={() => void signOut()} className={buttonClass("ghost", "sm")}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClass("ghost", "sm")}>
                Sign in
              </Link>
              <Link href="/register" className={buttonClass("primary", "sm")}>
                Join free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
