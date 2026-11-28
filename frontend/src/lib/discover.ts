import type { Athlete, SportKey } from './types';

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
}

export const emptyFilters: Filters = {
  query: '', sport: '', province: '', district: '', sector: '',
  ageMin: '', ageMax: '', positions: [], minHeight: '', minJump: '', verifiedOnly: false,
};

/**
 * Client-side filtering for the mock data set. In production this becomes
 * GET /api/v1/discover/athletes?... and the server does the filtering (see spec section 3.3).
 */
export function applyFilters(list: Athlete[], f: Filters): Athlete[] {
  const q = f.query.trim().toLowerCase();
  return list
    .filter((a) => {
      if (q && !`${a.firstName} ${a.lastName}`.toLowerCase().includes(q)) return false;
      if (f.province && a.province !== f.province) return false;
      if (f.district && a.district !== f.district) return false;
      if (f.sector && a.sector !== f.sector) return false;
      if (f.ageMin !== '' && a.age < f.ageMin) return false;
      if (f.ageMax !== '' && a.age > f.ageMax) return false;
      if (f.minHeight !== '' && (a.heightCm ?? 0) < f.minHeight) return false;
      if (f.verifiedOnly && !a.verified) return false;

      const profiles = f.sport ? a.sports.filter((s) => s.sport === f.sport) : a.sports;
      if (f.sport && profiles.length === 0) return false;
      if (f.positions.length && !profiles.some((s) => s.position && f.positions.includes(s.position))) return false;
      const minJump = f.minJump;
      if (minJump !== '' && !profiles.some((s) => (s.verticalJumpCm ?? 0) >= minJump)) return false;
      return true;
    })
    .sort((a, b) => Number(b.verified) - Number(a.verified) || a.age - b.age);
}

export function activeFilterCount(f: Filters): number {
  return [
    f.query, f.sport, f.province, f.district, f.sector,
    f.ageMin !== '', f.ageMax !== '', f.positions.length > 0,
    f.minHeight !== '', f.minJump !== '', f.verifiedOnly,
  ].filter(Boolean).length;
}
