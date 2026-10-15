import type { Athlete, SportKey, SportProfile } from './types';

export interface StatTile {
  /** Key on the SportProfile (promoted column) or inside profile.attributes */
  key: string;
  label: string;
  unit?: string;
}

export interface SportConfig {
  label: string;
  positions: { code: string; label: string }[];
  statTiles: StatTile[];
  dominantLabel?: string;
}

/**
 * Single source of truth for every sport: forms, portfolio view, and scout filters all read this.
 * Adding an eighth sport = add one entry here (and one Zod schema on the backend).
 */
export const SPORT_CONFIG: Record<SportKey, SportConfig> = {
  SOCCER: {
    label: 'Soccer',
    dominantLabel: 'Preferred foot',
    positions: [
      { code: 'GK', label: 'Goalkeeper' }, { code: 'CB', label: 'Centre back' },
      { code: 'LB', label: 'Left back' }, { code: 'RB', label: 'Right back' },
      { code: 'CDM', label: 'Defensive mid' }, { code: 'CM', label: 'Central mid' },
      { code: 'CAM', label: 'Attacking mid' }, { code: 'LW', label: 'Left wing' },
      { code: 'RW', label: 'Right wing' }, { code: 'ST', label: 'Striker' },
    ],
    statTiles: [
      { key: 'dominantSide', label: 'Preferred foot' },
      { key: 'paceRating', label: 'Pace', unit: '/100' },
      { key: 'passAccuracyPct', label: 'Pass accuracy', unit: '%' },
      { key: 'tacklesPerGame', label: 'Tackles per game' },
      { key: 'goals', label: 'Goals this season' },
    ],
  },
  BASKETBALL: {
    label: 'Basketball',
    positions: [
      { code: 'PG', label: 'Point guard' }, { code: 'SG', label: 'Shooting guard' },
      { code: 'SF', label: 'Small forward' }, { code: 'PF', label: 'Power forward' },
      { code: 'C', label: 'Centre' },
    ],
    statTiles: [
      { key: 'wingspanCm', label: 'Wingspan', unit: ' cm' },
      { key: 'verticalJumpCm', label: 'Vertical jump', unit: ' cm' },
      { key: 'fgPct', label: 'Field goals', unit: '%' },
      { key: 'threePtPct', label: 'Three-pointers', unit: '%' },
      { key: 'ppg', label: 'Points per game' },
    ],
  },
  VOLLEYBALL: {
    label: 'Volleyball',
    positions: [
      { code: 'SETTER', label: 'Setter' }, { code: 'OUTSIDE', label: 'Outside hitter' },
      { code: 'MIDDLE', label: 'Middle blocker' }, { code: 'OPPOSITE', label: 'Opposite' },
      { code: 'LIBERO', label: 'Libero' },
    ],
    statTiles: [
      { key: 'spikeReachCm', label: 'Spike height', unit: ' cm' },
      { key: 'blockReachCm', label: 'Block height', unit: ' cm' },
      { key: 'servePct', label: 'Serve success', unit: '%' },
      { key: 'receptionPct', label: 'Reception', unit: '%' },
    ],
  },
  HANDBALL: {
    label: 'Handball',
    dominantLabel: 'Throwing arm',
    positions: [
      { code: 'GK', label: 'Goalkeeper' }, { code: 'WING', label: 'Wing' },
      { code: 'PIVOT', label: 'Pivot' }, { code: 'BACK', label: 'Back' },
    ],
    statTiles: [
      { key: 'dominantSide', label: 'Throwing arm' },
      { key: 'verticalJumpCm', label: 'Jump height', unit: ' cm' },
      { key: 'penaltyConversionPct', label: 'Penalty conversion', unit: '%' },
      { key: 'goalsPerGame', label: 'Goals per game' },
    ],
  },
  TENNIS: {
    label: 'Tennis',
    dominantLabel: 'Dominant hand',
    positions: [],
    statTiles: [
      { key: 'dominantSide', label: 'Dominant hand' },
      { key: 'backhand', label: 'Backhand' },
      { key: 'serveSpeedKmh', label: 'Serve speed', unit: ' km/h' },
      { key: 'utr', label: 'UTR' },
    ],
  },
  SWIMMING: {
    label: 'Swimming',
    positions: [],
    statTiles: [
      { key: 'primaryStroke', label: 'Primary stroke' },
      { key: 'poolType', label: 'Pool' },
      { key: 'yearsPlaying', label: 'Years swimming' },
    ],
  },
  NETBALL: {
    label: 'Netball',
    positions: [
      { code: 'GS', label: 'Goal shooter' }, { code: 'GA', label: 'Goal attack' },
      { code: 'WA', label: 'Wing attack' }, { code: 'C', label: 'Centre' },
      { code: 'WD', label: 'Wing defence' }, { code: 'GD', label: 'Goal defence' },
      { code: 'GK', label: 'Goal keeper' },
    ],
    statTiles: [
      { key: 'circleShootingPct', label: 'Circle shooting', unit: '%' },
      { key: 'verticalJumpCm', label: 'Vertical jump', unit: ' cm' },
      { key: 'interceptionsPerGame', label: 'Interceptions per game' },
      { key: 'feedsPerGame', label: 'Feeds per game' },
    ],
  },
};

export const SPORT_KEYS = Object.keys(SPORT_CONFIG) as SportKey[];

const DISPLAY: Record<string, string> = {
  LEFT: 'Left', RIGHT: 'Right', BOTH: 'Both',
  ONE_HAND: 'One-handed', TWO_HAND: 'Two-handed',
  FREESTYLE: 'Freestyle', BACKSTROKE: 'Backstroke', BREASTSTROKE: 'Breaststroke', BUTTERFLY: 'Butterfly',
};

export function statValue(p: SportProfile, key: string): unknown {
  const direct = (p as unknown as Record<string, unknown>)[key];
  return direct ?? p.attributes[key];
}

export function displayStat(tile: StatTile, value: unknown): string {
  if (value === undefined || value === null || value === '') return 'Not provided';
  if (Array.isArray(value)) return value.join(', ');
  const text = DISPLAY[String(value)] ?? String(value);
  return tile.unit ? `${text}${tile.unit}` : text;
}

export function positionLabel(sport: SportKey, code?: string): string {
  if (!code) return '';
  return SPORT_CONFIG[sport].positions.find((p) => p.code === code)?.label ?? code;
}

/** The first three stats that have a value, used on scout result cards. */
export function topStats(athlete: Athlete, sport?: SportKey) {
  const profile = athlete.sports.find((s) => s.sport === sport) ?? athlete.sports[0];
  if (!profile) return [];
  return SPORT_CONFIG[profile.sport].statTiles
    .map((t) => ({ label: t.label, value: statValue(profile, t.key), tile: t }))
    .filter((s) => s.value !== undefined && s.value !== null)
    .slice(0, 3)
    .map((s) => ({ label: s.label, text: displayStat(s.tile, s.value) }));
}
