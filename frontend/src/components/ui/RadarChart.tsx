/** One colour and line style per series, so the chart never relies on colour alone. */
export const SERIES = [
  { color: '#1D6B45', dash: undefined, name: 'green, solid line' },
  { color: '#1479B8', dash: '6 4', name: 'blue, dashed line' },
  { color: '#9A6B00', dash: '2 3', name: 'amber, dotted line' },
  { color: '#8E3B8F', dash: '10 3 2 3', name: 'purple, dash-dot line' },
];

export interface RadarAxisSpec {
  key: string;
  label: string;
  /** Fixed scale, or null to scale to the largest value on the axis. */
  max: number | null;
}

export interface RadarSeries {
  id: string;
  name: string;
  /** One value per axis, in axis order. Missing values sit at the centre. */
  values: (number | null)[];
}

/** A radar (spider) chart drawn in SVG, with a legend and a text description for screen readers. */
export function RadarChart({ axes, series }: { axes: RadarAxisSpec[]; series: RadarSeries[] }) {
  const size = 360;
  const centre = size / 2;
  const radius = 120;
  const point = (axis: number, fraction: number) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * axis) / axes.length;
    return [centre + Math.cos(angle) * radius * fraction, centre + Math.sin(angle) * radius * fraction] as const;
  };
  const scales = axes.map((axis, i) => axis.max ?? Math.max(...series.map(s => s.values[i] ?? 0), 0));
  const description = series.map((s, index) => `${s.name} (${SERIES[index].name}): `
    + axes.map((axis, i) => `${axis.label} ${s.values[i] ?? 'none'}`).join(', ')).join('. ');

  return (
    <div className="mt-4 flex flex-col items-center gap-4 md:flex-row md:justify-center md:gap-10">
      <svg viewBox={`-80 -10 ${size + 160} ${size + 20}`} className="w-full max-w-[480px]" role="img" aria-label={`Radar chart. ${description}`}>
        {[0.25, 0.5, 0.75, 1].map(ring => (
          <polygon key={ring} points={axes.map((_, i) => point(i, ring).join(',')).join(' ')} fill="none" stroke="#D9E3DD" strokeWidth={1} />
        ))}
        {axes.map((axis, i) => {
          const [x, y] = point(i, 1);
          const [lx, ly] = point(i, 1.2);
          const anchor = Math.abs(lx - centre) < 4 ? 'middle' : lx > centre ? 'start' : 'end';
          return (
            <g key={axis.key}>
              <line x1={centre} y1={centre} x2={x} y2={y} stroke="#D9E3DD" strokeWidth={1} />
              <text x={lx} y={ly} textAnchor={anchor} dominantBaseline="middle" fontSize={12} fill="#5B6E64">{axis.label}</text>
            </g>
          );
        })}
        {series.map((s, index) => {
          const points = axes.map((_, i) => point(i, scales[i] > 0 ? Math.min(1, (s.values[i] ?? 0) / scales[i]) : 0));
          return (
            <g key={s.id}>
              <polygon points={points.map(p => p.join(',')).join(' ')} fill={SERIES[index].color} fillOpacity={0.1}
                stroke={SERIES[index].color} strokeWidth={2.5} strokeDasharray={SERIES[index].dash} strokeLinejoin="round" />
              {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3} fill={SERIES[index].color} />)}
            </g>
          );
        })}
      </svg>
      <ul className="space-y-2 text-sm">
        {series.map((s, index) => (
          <li key={s.id} className="flex items-center gap-2">
            <svg width="28" height="8" aria-hidden="true"><line x1="0" y1="4" x2="28" y2="4" stroke={SERIES[index].color} strokeWidth={2.5} strokeDasharray={SERIES[index].dash} /></svg>
            {s.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
