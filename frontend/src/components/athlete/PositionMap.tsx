import type { SportKey } from '@/lib/types';
import { SPORT_CONFIG } from '@/lib/sports';
import { cn } from '@/lib/utils';

/** Shows every position in the sport and highlights where the athlete plays. */
export function PositionMap({ sport, position, secondary = [] }: { sport: SportKey; position?: string; secondary?: string[] }) {
  const positions = SPORT_CONFIG[sport].positions;
  if (positions.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">Position</h3>
      <ul className="flex flex-wrap gap-2">
        {positions.map((p) => {
          const main = p.code === position;
          const alt = secondary.includes(p.code);
          return (
            <li
              key={p.code}
              title={p.label}
              className={cn(
                'rounded-md px-2.5 py-1.5 text-sm font-semibold ring-1',
                main ? 'bg-pitch text-white ring-pitch' : alt ? 'bg-pitch-soft text-pitch-dark ring-pitch/30' : 'bg-white text-mute ring-line'
              )}
            >
              {p.code}
              {main && <span className="sr-only"> (main position)</span>}
              {alt && <span className="sr-only"> (also plays)</span>}
            </li>
          );
        })}
      </ul>
      {position && (
        <p className="mt-2 text-sm text-mute">
          Plays as {SPORT_CONFIG[sport].positions.find((p) => p.code === position)?.label.toLowerCase()}.
        </p>
      )}
    </div>
  );
}
