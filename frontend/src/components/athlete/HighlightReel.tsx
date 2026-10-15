'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import type { Clip } from '@/lib/types';
import { cn, formatDuration } from '@/lib/utils';

function Player({ clip }: { clip: Clip }) {
  if (clip.src) {
    return (
      <video
        key={clip.id}
        controls
        playsInline
        preload="none"
        poster={clip.poster}
        className="aspect-video w-full rounded-xl bg-ink"
      >
        <source src={clip.src} />
      </video>
    );
  }
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl bg-ink text-white">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sun text-ink">
        <Play className="h-6 w-6 translate-x-0.5" aria-hidden="true" />
      </span>
      <p className="text-sm text-white/80">Video loads here once uploaded</p>
    </div>
  );
}

export function HighlightReel({ clips }: { clips: Clip[] }) {
  const [activeId, setActiveId] = useState(clips[0]?.id);
  const [tag, setTag] = useState<string>('');
  if (clips.length === 0) {
    return <p className="panel p-4 text-sm text-mute">No highlight videos for this sport yet.</p>;
  }
  const tags = Array.from(new Set(clips.flatMap((c) => c.tags)));
  const visible = tag ? clips.filter((c) => c.tags.includes(tag)) : clips;
  const active = clips.find((c) => c.id === activeId) ?? clips[0];

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">Highlights</h3>
      <Player clip={active} />
      <p className="mt-2 font-medium">{active.title}</p>

      {tags.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter highlights by tag">
          {['', ...tags].map((t) => (
            <button
              key={t || 'all'}
              type="button"
              onClick={() => setTag(t)}
              aria-pressed={tag === t}
              className={cn('min-h-[36px] rounded-full px-3 text-xs font-medium ring-1', tag === t ? 'bg-ink text-white ring-ink' : 'bg-white text-ink ring-line')}
            >
              {t || 'All'}
            </button>
          ))}
        </div>
      )}

      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {visible.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => setActiveId(c.id)}
              aria-current={c.id === active.id}
              className={cn('w-full rounded-lg text-left ring-1', c.id === active.id ? 'ring-2 ring-pitch' : 'ring-line')}
            >
              <span className="relative flex aspect-video items-center justify-center rounded-t-lg bg-pitch-dark text-white">
                <Play className="h-5 w-5" aria-hidden="true" />
                <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 text-[11px] tabular-nums">{formatDuration(c.durationSec)}</span>
              </span>
              <span className="block p-2 text-xs font-medium leading-snug">{c.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
