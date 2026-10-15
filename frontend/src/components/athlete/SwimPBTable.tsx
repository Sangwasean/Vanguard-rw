export function SwimPBTable({ pbs, pool }: { pbs: Record<string, Record<string, string>>; pool?: string }) {
  const strokes = Object.keys(pbs);
  const distances = ['50', '100', '200'];
  const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">Personal bests{pool ? ` (${pool} pool)` : ''}</h3>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[320px] text-left text-sm">
          <thead className="bg-chalk text-mute">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Stroke</th>
              {distances.map((d) => <th key={d} scope="col" className="px-3 py-2 font-medium">{d} m</th>)}
            </tr>
          </thead>
          <tbody>
            {strokes.map((s) => (
              <tr key={s} className="border-t border-line">
                <th scope="row" className="px-3 py-2 font-semibold">{label(s)}</th>
                {distances.map((d) => (
                  <td key={d} className="px-3 py-2 font-display text-base font-bold tabular-nums">{pbs[s][d] ?? '-'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
