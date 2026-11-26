'use client';

import { cellsOf, districtsOf, provinceNames, sectorsOf, villagesOf } from '@/lib/geo';
import { SelectField } from '@/components/ui/SelectField';

export interface LocationValue {
  province: string;
  district: string;
  sector: string;
  cell?: string;
  village?: string;
}

/** Province -> District -> Sector (-> Cell -> Village). Each level resets the ones below it. */
export function LocationPicker({
  value,
  onChange,
  idPrefix = 'loc',
  allowAny = true,
  showCellVillage = false,
  errors,
}: {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  idPrefix?: string;
  allowAny?: boolean;
  showCellVillage?: boolean;
  errors?: Partial<Record<keyof LocationValue, string>>;
}) {
  const districts = districtsOf(value.province);
  const sectors = sectorsOf(value.province, value.district);
  const cells = showCellVillage ? cellsOf(value.province, value.district, value.sector) : [];
  const villages =
    showCellVillage && value.cell
      ? villagesOf(value.province, value.district, value.sector, value.cell)
      : [];
  const placeholder = allowAny ? 'Any' : 'Select';

  const gridClass = allowAny
    ? 'grid gap-3'
    : showCellVillage
      ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid gap-3 sm:grid-cols-3';

  return (
    <div className={gridClass}>
      <SelectField
        id={`${idPrefix}-province`}
        label="Province"
        placeholder={placeholder}
        value={value.province}
        options={provinceNames.map((p) => ({ value: p, label: p }))}
        onValueChange={(province) =>
          onChange({
            province,
            district: '',
            sector: '',
            ...(showCellVillage ? { cell: '', village: '' } : {}),
          })
        }
        error={errors?.province}
      />
      <SelectField
        id={`${idPrefix}-district`}
        label="District"
        placeholder={placeholder}
        value={value.district}
        options={districts.map((d) => ({ value: d.name, label: d.name }))}
        onValueChange={(district) =>
          onChange({
            ...value,
            district,
            sector: '',
            ...(showCellVillage ? { cell: '', village: '' } : {}),
          })
        }
        disabled={!value.province}
        error={errors?.district}
      />
      <SelectField
        id={`${idPrefix}-sector`}
        label={allowAny ? 'Sector' : 'Sector (optional)'}
        placeholder={placeholder}
        value={value.sector}
        options={sectors.map((s) => ({ value: s, label: s }))}
        onValueChange={(sector) =>
          onChange({
            ...value,
            sector,
            ...(showCellVillage ? { cell: '', village: '' } : {}),
          })
        }
        disabled={!value.district || sectors.length === 0}
        error={errors?.sector}
      />
      {showCellVillage && (
        <>
          <SelectField
            id={`${idPrefix}-cell`}
            label="Cell (optional)"
            placeholder={placeholder}
            value={value.cell ?? ''}
            options={cells.map((c) => ({ value: c, label: c }))}
            onValueChange={(cell) =>
              onChange({ ...value, cell, village: '' })
            }
            disabled={!value.sector || cells.length === 0}
            error={errors?.cell}
          />
          <SelectField
            id={`${idPrefix}-village`}
            label="Village (optional)"
            placeholder={placeholder}
            value={value.village ?? ''}
            options={villages.map((v) => ({ value: v, label: v }))}
            onValueChange={(village) => onChange({ ...value, village })}
            disabled={!value.cell || villages.length === 0}
            error={errors?.village}
          />
        </>
      )}
    </div>
  );
}
