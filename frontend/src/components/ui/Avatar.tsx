'use client';

import { useState } from 'react';
import { cn, initials } from '@/lib/utils';

const TINTS = ['bg-pitch text-white', 'bg-lake text-white', 'bg-sun text-ink', 'bg-ink text-white'];
const SIZES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  nav: 'h-10 w-10 text-sm',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-3xl',
  '2xl': 'h-32 w-32 text-4xl',
};

export type AvatarSize = keyof typeof SIZES;

/**
 * A person's or club's initials in a tinted circle, or their photo when `src` is given. The initials stay underneath
 * while the photo loads and come back if it fails. Decorative: the name is always shown next to it.
 */
export function Avatar({ name, size = 'md', src, tint, className }: {
  name: string;
  size?: AvatarSize;
  /** The photo to show over the initials. */
  src?: string | null;
  /** Background and text colour classes for the initials, replacing the colour picked from the name. */
  tint?: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const nameTint = TINTS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TINTS.length];
  const photo = src && failedSrc !== src ? src : null;

  return (
    <span
      aria-hidden="true"
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold', tint ?? nameTint, SIZES[size], className)}
    >
      {initials(name)}
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- signed API links, already sized; next/image would re-proxy private photos
        <img
          src={photo}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(photo)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}
