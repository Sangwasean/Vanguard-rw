import type { SportKey } from './types';

export interface SportConfig {
  label: string;
  positions: { code: string; label: string }[];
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
  },
  BASKETBALL: {
    label: 'Basketball',
    positions: [
      { code: 'PG', label: 'Point guard' }, { code: 'SG', label: 'Shooting guard' },
      { code: 'SF', label: 'Small forward' }, { code: 'PF', label: 'Power forward' },
      { code: 'C', label: 'Centre' },
    ],
  },
  VOLLEYBALL: {
    label: 'Volleyball',
    positions: [
      { code: 'SETTER', label: 'Setter' }, { code: 'OUTSIDE', label: 'Outside hitter' },
      { code: 'MIDDLE', label: 'Middle blocker' }, { code: 'OPPOSITE', label: 'Opposite' },
      { code: 'LIBERO', label: 'Libero' },
    ],
  },
  HANDBALL: {
    label: 'Handball',
    dominantLabel: 'Throwing arm',
    positions: [
      { code: 'GK', label: 'Goalkeeper' }, { code: 'WING', label: 'Wing' },
      { code: 'PIVOT', label: 'Pivot' }, { code: 'BACK', label: 'Back' },
    ],
  },
  TENNIS: {
    label: 'Tennis',
    dominantLabel: 'Dominant hand',
    positions: [],
  },
  SWIMMING: {
    label: 'Swimming',
    positions: [],
  },
  NETBALL: {
    label: 'Netball',
    positions: [
      { code: 'GS', label: 'Goal shooter' }, { code: 'GA', label: 'Goal attack' },
      { code: 'WA', label: 'Wing attack' }, { code: 'C', label: 'Centre' },
      { code: 'WD', label: 'Wing defence' }, { code: 'GD', label: 'Goal defence' },
      { code: 'GK', label: 'Goal keeper' },
    ],
  },
};

export const SPORT_KEYS = Object.keys(SPORT_CONFIG) as SportKey[];

export function positionLabel(sport: SportKey, code?: string): string {
  if (!code) return '';
  return SPORT_CONFIG[sport].positions.find((p) => p.code === code)?.label ?? code;
}
