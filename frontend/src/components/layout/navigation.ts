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
  Swords,
  Ticket,
  Trophy,
  ClipboardList,
  UserRoundPlus,
  UsersRound,
  Contact,
  Settings2,
  Sparkles,
  Medal,
  type LucideIcon,
} from 'lucide-react';
import { apiRole, canSearchAthletes, canViewTalent } from '@/lib/session';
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
          { href: '/competitions', label: 'Competitions', icon: Medal },
          { href: '/spotlight', label: 'Spotlight', icon: Sparkles },
        ],
      },
    ];
  }

  const role = apiRole(apiUser);
  const talent = canViewTalent(apiUser);
  const athleteSearch = canSearchAthletes(apiUser);
  // Unvetted scouts cannot contact families yet, so they get neither messages nor sent requests.
  const contacts = role === 'ORG_ADMIN' || ((role === 'SCOUT' || role === 'COACH') && talent);
  const owner = role === 'GUARDIAN' || role === 'ATHLETE';
  const messaging = owner || contacts;

  const main: NavItem[] = [
    { href: role === 'SUPER_ADMIN' ? '/admin' : '/dashboard', label: role === 'SUPER_ADMIN' ? 'Admin portal' : 'Dashboard', icon: LayoutDashboard },
    ...(role === 'COACH' ? [
      { href: '/coach', label: 'My squad', icon: UsersRound },
      { href: '/coach/profile', label: 'My coach profile', icon: Contact },
    ] : []),
    ...(athleteSearch ? [{ href: '/scout', label: 'Discover athletes', icon: Search }] : []),
    // Scouts see rankings only once an admin approves them; every other signed-in account can.
    ...(role === 'SCOUT' && !talent ? [] : [{ href: '/rankings', label: 'Rankings', icon: Trophy }]),
    ...(role === 'SCOUT' && !talent ? [{ href: '/scout/apply', label: 'Scout verification', icon: BadgeCheck }] : []),
    ...(role === 'SCOUT' && talent ? [{ href: '/scout/profile', label: 'My scout profile', icon: Contact }] : []),
    ...(messaging ? [{ href: '/inbox', label: 'Messages', icon: MessageSquare }] : []),
    ...(contacts ? [{ href: '/requests', label: 'Sent requests', icon: Send }] : []),
    { href: '/feed', label: 'Feed', icon: Newspaper },
  ];

  const explore: NavItem[] = [
    { href: '/matches', label: 'Matches', icon: Swords },
    { href: '/events', label: 'Events & tryouts', icon: CalendarDays },
    { href: '/orgs', label: 'Clubs & academies', icon: Building2 },
    { href: '/competitions', label: 'Competitions', icon: Medal },
    { href: '/spotlight', label: 'Spotlight', icon: Sparkles },
    ...(owner ? [{ href: '/me/passes', label: 'My passes', icon: Ticket }] : []),
    ...(owner ? [{ href: '/me/spotlights', label: 'My spotlights', icon: Sparkles }] : []),
  ];

  const manage: NavItem[] = [
    ...(role === 'GUARDIAN' ? [{ href: '/dashboard?add=athlete', label: 'Add an athlete', icon: UserRoundPlus }] : []),
    ...(role === 'ATHLETE' ? [
      { href: '/dashboard?add=athlete', label: 'My profile', icon: UserRoundPlus },
      { href: '/me/games', label: 'My games', icon: Trophy },
    ] : []),
    ...(role === 'ORG_ADMIN' ? [
      { href: '/club/athletes', label: 'Athletes & roster', icon: UsersRound },
      { href: '/club/manage', label: 'Club management', icon: Settings2 },
    ] : []),
    ...(role === 'REGISTRAR' ? [
      { href: '/registrar', label: 'Athletes', icon: ClipboardList },
    ] : []),
    ...(role === 'EVENT_ORGANIZER' || role === 'ORG_ADMIN' || role === 'SUPER_ADMIN' ? [{ href: '/events/new', label: 'Create event', icon: CalendarPlus }] : []),
    ...(role === 'REGISTRAR' ? [{ href: '/events/new', label: 'Create match', icon: CalendarPlus }] : []),
    ...(role === 'EVENT_ORGANIZER' ? [{ href: '/organizer/profile', label: 'My organiser profile', icon: Contact }] : []),
  ];

  const admin: NavItem[] = role === 'SUPER_ADMIN'
    ? [
        { href: '/admin/scouts', label: 'Scout approvals', icon: ShieldCheck },
        { href: '/admin/verifications', label: 'ID verifications', icon: IdCard },
        { href: '/admin/organizations', label: 'Organisations', icon: Building2 },
        { href: '/admin/spotlights', label: 'Talent spotlight', icon: Sparkles },
      ]
    : [];

  return [
    { items: main },
    { items: explore },
    ...(manage.length ? [{ items: manage }] : []),
    ...(admin.length ? [{ items: admin }] : []),
  ];
}

/** True when `pathname` is the item's page or a page beneath it, without `/events` also matching `/events/new`. */
export function isActive(pathname: string, href: string, allHrefs: string[]): boolean {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  return !allHrefs.some((other) => other !== href && other.startsWith(`${href}/`) && (pathname === other || pathname.startsWith(`${other}/`)));
}
