import Link from 'next/link';
import { ArrowUpRight, Zap } from 'lucide-react';
import type { NavItem } from '@/components/layout/navigation';
import { Section } from './parts';

/** Shortcuts to the pages a role uses most. */
export function QuickActionsCard({ actions }: { actions: NavItem[] }) {
  if (actions.length === 0) return null;
  return (
    <Section id="quick-actions" title="Quick actions" icon={Zap}>
      <ul className="grid grid-cols-2 gap-2">
        {actions.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex h-full min-h-[76px] flex-col justify-between gap-2 rounded-xl border border-line/80 bg-chalk/50 p-3 transition-colors hover:border-pitch/40 hover:bg-pitch-soft/60"
            >
              <span className="flex items-center justify-between">
                <Icon className="size-5 text-pitch" aria-hidden="true" />
                <ArrowUpRight className="size-4 text-mute transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold leading-tight">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
