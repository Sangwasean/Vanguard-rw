import type { SportKey } from './types';

export interface Filters {
  query: string;
  sport: SportKey | '';
  province: string;
  district: string;
  sector: string;
  ageMin: number | '';
  ageMax: number | '';
  positions: string[];
  minHeight: number | '';
  minJump: number | '';
  verifiedOnly: boolean;
  /** 'rating' orders by verified rating in the chosen sport; it needs a sport. */
  sort: '' | 'rating';
}

export const emptyFilters: Filters = {
  query: '', sport: '', province: '', district: '', sector: '',
  ageMin: '', ageMax: '', positions: [], minHeight: '', minJump: '', verifiedOnly: false, sort: '',
};

export function activeFilterCount(f: Filters): number {
  return [
    f.query, f.sport, f.province, f.district, f.sector,
    f.ageMin !== '', f.ageMax !== '', f.positions.length > 0,
    f.minHeight !== '', f.minJump !== '', f.verifiedOnly,
  ].filter(Boolean).length;
}
