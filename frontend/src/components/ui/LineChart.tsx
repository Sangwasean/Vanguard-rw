/** A small SVG line chart for a value over time, such as match rating. Points with no value leave a gap. */
export function LineChart({ points, max, label }: { points: { label: string; value: number | null }[]; max: number; label: string }) {
  const width = 640;
  const height = 200;
  const pad = { top: 12, right: 12, bottom: 28, left: 32 };
  const innerWidth = width - pad.left - pad.right;
  const innerHeight = height - pad.top - pad.bottom;
  const x = (index: number) => pad.left + (points.length <= 1 ? innerWidth / 2 : (innerWidth * index) / (points.length - 1));
  const y = (value: number) => pad.top + innerHeight - (Math.min(value, max) / max) * innerHeight;
  const segments: string[][] = [[]];
  points.forEach((point, index) => {
    if (point.value === null) segments.push([]);
    else segments[segments.length - 1].push(`${x(index)},${y(point.value)}`);
  });
  const ticks = [0, max / 2, max];
  const description = points.map(point => `${point.label}: ${point.value ?? 'no value'}`).join(', ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={`${label}. ${description}`}>
      {ticks.map(tick => (
        <g key={tick}>
          <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="#D9E3DD" strokeWidth={1} />
          <text x={pad.left - 6} y={y(tick)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="#5B6E64">{tick}</text>
        </g>
      ))}
      {segments.filter(segment => segment.length > 1).map((segment, index) => (
        <polyline key={index} points={segment.join(' ')} fill="none" stroke="#1D6B45" strokeWidth={2.5} strokeLinejoin="round" />
      ))}
      {points.map((point, index) => point.value !== null && (
        <circle key={index} cx={x(index)} cy={y(point.value)} r={4} fill="#1D6B45"><title>{`${point.label}: ${point.value}`}</title></circle>
      ))}
      {points.map((point, index) => (points.length <= 8 || index % Math.ceil(points.length / 8) === 0) && (
        <text key={`label-${index}`} x={x(index)} y={height - 8} textAnchor="middle" fontSize={11} fill="#5B6E64">{point.label}</text>
      ))}
    </svg>
  );
}
