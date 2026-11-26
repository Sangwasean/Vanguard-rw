import rwandaLocations from './rwanda-locations.json';

export interface CellGeo { name: string; villages: string[] }
export interface SectorGeo { name: string; cells: CellGeo[] }
export interface DistrictGeo { name: string; sectors: SectorGeo[] }
export interface ProvinceGeo { name: string; districts: DistrictGeo[] }

// Rwanda's province, district, sector, cell, and village hierarchy. Kept in sync with backend/resources/data/rwanda-locations.json.
export const GEO: ProvinceGeo[] = rwandaLocations as ProvinceGeo[];

export const provinceNames = GEO.map((p) => p.name);

export function districtsOf(province: string): DistrictGeo[] {
  return GEO.find((p) => p.name === province)?.districts ?? [];
}

function sectorObjsOf(province: string, district: string): SectorGeo[] {
  return districtsOf(province).find((x) => x.name === district)?.sectors ?? [];
}

export function sectorsOf(province: string, district: string): string[] {
  return sectorObjsOf(province, district).map((s) => s.name);
}

function cellObjsOf(province: string, district: string, sector: string): CellGeo[] {
  return sectorObjsOf(province, district).find((s) => s.name === sector)?.cells ?? [];
}

export function cellsOf(province: string, district: string, sector: string): string[] {
  return cellObjsOf(province, district, sector).map((c) => c.name);
}

export function villagesOf(province: string, district: string, sector: string, cell: string): string[] {
  return cellObjsOf(province, district, sector).find((c) => c.name === cell)?.villages ?? [];
}
