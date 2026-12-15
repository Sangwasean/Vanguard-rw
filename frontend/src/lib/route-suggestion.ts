/** Pages people often type by hand, used to suggest the one they probably meant on the not-found page. */
const KNOWN_ROUTES = [
  '/', '/login', '/register', '/forgot-password', '/dashboard', '/feed', '/matches', '/events', '/events/new', '/rankings',
  '/orgs', '/settings', '/inbox', '/notifications', '/me/passes', '/me/games', '/contact', '/onboarding', '/registrar',
  '/scout', '/coach', '/admin',
];

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/**
 * The known page closest to a mistyped address, such as `/login` for `/login]` or `/matchs`, or null when nothing is
 * close enough to be a sensible guess.
 */
export function suggestRoute(pathname: string): string | null {
  let cleaned: string;
  try {
    cleaned = decodeURIComponent(pathname);
  } catch {
    cleaned = pathname;
  }
  // Stray brackets, quotes and trailing slashes are the most common slips, so drop them before comparing.
  cleaned = cleaned.toLowerCase().replace(/[^a-z0-9/-]+/g, '').replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1') || '/';

  let best: { route: string; distance: number } | null = null;
  for (const route of KNOWN_ROUTES) {
    const distance = editDistance(cleaned, route);
    if (!best || distance < best.distance) best = { route, distance };
  }
  if (!best || best.route === pathname) return null;
  const allowed = Math.max(1, Math.floor(best.route.length / 4));
  return best.distance <= allowed ? best.route : null;
}
