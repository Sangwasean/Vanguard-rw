/**
 * Rwanda administrative hierarchy: 5 provinces (incl. City of Kigali) and 30 districts.
 * Sectors below are a starter sample. In production, load the full list (416 sectors, ~2,148 cells)
 * from GET /api/v1/geo/* which is backed by the seeded Province/District/Sector/Cell tables.
 */
export interface DistrictGeo { name: string; sectors: string[] }
export interface ProvinceGeo { name: string; districts: DistrictGeo[] }

const d = (name: string, sectors: string[] = []): DistrictGeo => ({ name, sectors });

export const GEO: ProvinceGeo[] = [
  {
    name: 'City of Kigali',
    districts: [
      d('Gasabo', ['Bumbogo', 'Gatsata', 'Gisozi', 'Jabana', 'Jali', 'Kacyiru', 'Kimihurura', 'Kimironko', 'Kinyinya', 'Ndera', 'Nduba', 'Remera', 'Rusororo', 'Rutunga']),
      d('Kicukiro', ['Gahanga', 'Gatenga', 'Gikondo', 'Kagarama', 'Kanombe', 'Kicukiro', 'Kigarama', 'Masaka', 'Niboye', 'Nyarugunga']),
      d('Nyarugenge', ['Gitega', 'Kanyinya', 'Kigali', 'Kimisagara', 'Mageragere', 'Muhima', 'Nyakabanda', 'Nyamirambo', 'Nyarugenge', 'Rwezamenyo']),
    ],
  },
  {
    name: 'Northern Province',
    districts: [d('Burera'), d('Gakenke'), d('Gicumbi'), d('Musanze', ['Cyuve', 'Gataraga', 'Kimonyi', 'Muhoza', 'Nyange']), d('Rulindo')],
  },
  {
    name: 'Southern Province',
    districts: [
      d('Gisagara'),
      d('Huye', ['Gishamvu', 'Karama', 'Kigoma', 'Kinazi', 'Maraba', 'Mbazi', 'Mukura', 'Ngoma', 'Ruhashya', 'Rusatira', 'Rwaniro', 'Simbi', 'Tumba']),
      d('Kamonyi'), d('Muhanga'), d('Nyamagabe'), d('Nyanza'), d('Nyaruguru'), d('Ruhango'),
    ],
  },
  {
    name: 'Eastern Province',
    districts: [d('Bugesera'), d('Gatsibo'), d('Kayonza'), d('Kirehe'), d('Ngoma'), d('Nyagatare'), d('Rwamagana')],
  },
  {
    name: 'Western Province',
    districts: [
      d('Karongi'), d('Ngororero'), d('Nyabihu'), d('Nyamasheke'),
      d('Rubavu', ['Gisenyi', 'Nyamyumba', 'Rubavu']),
      d('Rusizi', ['Kamembe', 'Gihundwe', 'Nkanka']),
      d('Rutsiro'),
    ],
  },
];

export const provinceNames = GEO.map((p) => p.name);

export function districtsOf(province: string): DistrictGeo[] {
  return GEO.find((p) => p.name === province)?.districts ?? [];
}

export function sectorsOf(province: string, district: string): string[] {
  return districtsOf(province).find((x) => x.name === district)?.sectors ?? [];
}
