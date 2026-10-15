import { cn, initials } from '@/lib/utils';

const TINTS = ['bg-pitch text-white', 'bg-lake text-white', 'bg-sun text-ink', 'bg-ink text-white'];
const SIZES = { sm: 'h-9 w-9 text-xs', md: 'h-12 w-12 text-sm', lg: 'h-16 w-16 text-lg', xl: 'h-24 w-24 text-3xl' };

export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof SIZES }) {
  const tint = TINTS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TINTS.length];
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold', tint, SIZES[size])}
    >
      {initials(name)}
    </span>
  );
}
