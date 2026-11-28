import {
  BadgeCheck,
  Building2,
  CalendarDays,
  CalendarPlus,
  IdCard,
  LayoutDashboard,
  MessageSquare,
  Newspaper,
  Search,
  Send,
  ShieldCheck,
  Ticket,
  UserRoundPlus,
  type LucideIcon,
} from 'lucide-react';
import { apiRole, canViewTalent } from '@/lib/session';
import type { AuthUser } from '@/lib/auth';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

/**
 * Sidebar destinations for the signed-in user's role. Only links the API will actually let them use are shown.
 */
export function navigationFor(apiUser: AuthUser | null): NavGroup[] {
  if (!apiUser) {
    return [
      {
        items: [
          { href: '/events', label: 'Events & tryouts', icon: CalendarDays },
          { href: '/orgs', label: 'Clubs & academies', icon: Building2 },
        ],
      },
    ];
  }

  const role = apiRole(apiUser);
  const talent = canViewTalent(apiUser);
  // Unvetted scouts cannot contact families yet, so they get neither messages nor sent requests.
  const contacts = role === 'ORG_ADMIN' || (role === 'SCOUT' && talent);
  const messaging = role === 'GUARDIAN' || contacts;

  const main: NavItem[] = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ...(talent ? [{ href: '/scout', label: 'Discover talent', icon: Search }] : []),
    ...(role === 'SCOUT' && !talent ? [{ href: '/scout/apply', label: 'Scout verification', icon: BadgeCheck }] : []),
    ...(messaging ? [{ href: '/inbox', label: 'Messages', icon: MessageSquare }] : []),
    ...(contacts ? [{ href: '/requests', label: 'Sent requests', icon: Send }] : []),
    { href: '/feed', label: 'Feed', icon: Newspaper },
  ];

  const explore: NavItem[] = [
    { href: '/events', label: 'Events & tryouts', icon: CalendarDays },
    { href: '/orgs', label: 'Clubs & academies', icon: Building2 },
    ...(role === 'GUARDIAN' ? [{ href: '/me/passes', label: 'My passes', icon: Ticket }] : []),
  ];

  const manage: NavItem[] = [
    ...(role === 'GUARDIAN' ? [{ href: '/athletes/new', label: 'Add an athlete', icon: UserRoundPlus }] : []),
    ...(role === 'EVENT_ORGANIZER' || role === 'ORG_ADMIN' || role === 'SUPER_ADMIN' ? [{ href: '/events/new', label: 'Create event', icon: CalendarPlus }] : []),
  ];

  const admin: NavItem[] = role === 'SUPER_ADMIN'
    ? [
        { href: '/admin/scouts', label: 'Scout approvals', icon: ShieldCheck },
        { href: '/admin/verifications', label: 'ID verifications', icon: IdCard },
        { href: '/admin/organizations', label: 'Organisations', icon: Building2 },
      ]
    : [];

  return [
    { items: main },
    { label: 'Explore', items: explore },
    ...(manage.length ? [{ label: 'Manage', items: manage }] : []),
    ...(admin.length ? [{ label: 'Admin', items: admin }] : []),
  ];
}

/** True when `pathname` is the item's page or a page beneath it, without `/events` also matching `/events/new`. */
export function isActive(pathname: string, href: string, allHrefs: string[]): boolean {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  return !allHrefs.some((other) => other !== href && other.startsWith(`${href}/`) && (pathname === other || pathname.startsWith(`${other}/`)));
}
