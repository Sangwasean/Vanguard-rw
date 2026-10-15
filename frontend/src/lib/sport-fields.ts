import type { SportKey } from './types';

export type ColumnKey = 'dominantSide' | 'verticalJumpCm' | 'wingspanCm';

export interface FieldDef {
  key: string;
  label: string;
  kind: 'number' | 'select';
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
  hint?: string;
}

export interface SportFormDef {
  /** Promoted columns that apply to this sport (filterable by scouts) */
  columns: ColumnKey[];
  /** Whether the dominant side (foot / arm / hand) is required */
  sideRequired?: boolean;
  /** Sport-specific attributes stored in AthleteSportProfile.attributes */
  fields: FieldDef[];
}

const pct = (key: string, label: string): FieldDef => ({ key, label, kind: 'number', unit: '%', min: 0, max: 100 });

export const SIDE_OPTIONS = [
  { value: 'LEFT', label: 'Left' },
  { value: 'RIGHT', label: 'Right' },
  { value: 'BOTH', label: 'Both' },
];

export const COLUMN_RANGE: Record<ColumnKey | 'yearsPlaying', { label: string; min: number; max: number; unit: string }> = {
  dominantSide: { label: 'Dominant side', min: 0, max: 0, unit: '' },
  verticalJumpCm: { label: 'Vertical jump', min: 10, max: 150, unit: 'cm' },
  wingspanCm: { label: 'Wingspan', min: 120, max: 260, unit: 'cm' },
  yearsPlaying: { label: 'Years playing', min: 0, max: 20, unit: 'years' },
};

export const SWIM_STROKES = ['FREESTYLE', 'BACKSTROKE', 'BREASTSTROKE', 'BUTTERFLY'] as const;
export const SWIM_DISTANCES = ['50', '100', '200'] as const;

/** Form definition per sport. Adding a sport = one entry here and one in SPORT_CONFIG. */
export const SPORT_FIELDS: Record<SportKey, SportFormDef> = {
  SOCCER: {
    columns: ['dominantSide'],
    sideRequired: true,
    fields: [
      { key: 'paceRating', label: 'Pace rating', kind: 'number', unit: '/100', min: 1, max: 100, hint: 'Your own honest rating, or a coach\'s.' },
      pct('passAccuracyPct', 'Pass accuracy'),
      { key: 'tacklesPerGame', label: 'Tackles per game', kind: 'number', min: 0, max: 20, step: 0.1 },
      { key: 'goals', label: 'Goals this season', kind: 'number', min: 0, max: 200 },
    ],
  },
  BASKETBALL: {
    columns: ['wingspanCm', 'verticalJumpCm'],
    fields: [
      pct('fgPct', 'Field goal percentage'),
      pct('threePtPct', 'Three-point percentage'),
      { key: 'ppg', label: 'Points per game', kind: 'number', min: 0, max: 80, step: 0.1 },
    ],
  },
  VOLLEYBALL: {
    columns: [],
    fields: [
      { key: 'spikeReachCm', label: 'Spike height', kind: 'number', unit: 'cm', min: 150, max: 380 },
      { key: 'blockReachCm', label: 'Block height', kind: 'number', unit: 'cm', min: 150, max: 380 },
      pct('servePct', 'Serve success'),
      pct('receptionPct', 'Reception'),
    ],
  },
  HANDBALL: {
    columns: ['dominantSide', 'verticalJumpCm'],
    sideRequired: true,
    fields: [
      pct('penaltyConversionPct', 'Penalty conversion'),
      { key: 'goalsPerGame', label: 'Goals per game', kind: 'number', min: 0, max: 30, step: 0.1 },
    ],
  },
  TENNIS: {
    columns: ['dominantSide'],
    sideRequired: true,
    fields: [
      {
        key: 'backhand', label: 'Backhand', kind: 'select',
        options: [{ value: 'ONE_HAND', label: 'One-handed' }, { value: 'TWO_HAND', label: 'Two-handed' }],
      },
      { key: 'serveSpeedKmh', label: 'Serve speed', kind: 'number', unit: 'km/h', min: 50, max: 260 },
      { key: 'utr', label: 'Universal Tennis Rating (UTR)', kind: 'number', min: 1, max: 16.5, step: 0.1, hint: 'Leave blank if you do not have one.' },
    ],
  },
  SWIMMING: {
    columns: [],
    fields: [
      {
        key: 'primaryStroke', label: 'Primary stroke', kind: 'select',
        options: [
          { value: 'FREESTYLE', label: 'Freestyle' }, { value: 'BACKSTROKE', label: 'Backstroke' },
          { value: 'BREASTSTROKE', label: 'Breaststroke' }, { value: 'BUTTERFLY', label: 'Butterfly' },
        ],
      },
      { key: 'poolType', label: 'Pool length for your times', kind: 'select', options: [{ value: '25 m', label: '25 m' }, { value: '50 m', label: '50 m' }] },
    ],
  },
  NETBALL: {
    columns: ['verticalJumpCm'],
    fields: [
      pct('circleShootingPct', 'Circle shooting accuracy'),
      { key: 'interceptionsPerGame', label: 'Interceptions per game', kind: 'number', min: 0, max: 30, step: 0.1 },
      { key: 'feedsPerGame', label: 'Feeds per game', kind: 'number', min: 0, max: 60, step: 0.1 },
    ],
  },
};
