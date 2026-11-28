const base =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50';

const variants = {
  primary: 'bg-pitch text-white shadow-sm hover:bg-pitch-dark',
  sun: 'bg-sun text-ink hover:brightness-95',
  outline: 'border border-line bg-white text-ink shadow-sm shadow-ink/[0.03] hover:border-pitch/40 hover:bg-pitch-soft/60',
  ghost: 'text-ink hover:bg-pitch-soft',
  light: 'bg-white text-ink hover:bg-sun',
  danger: 'bg-danger text-white hover:brightness-110',
} as const;

const sizes = { sm: 'px-3 text-sm', md: 'px-4 text-sm', lg: 'px-6 text-base' } as const;

export function buttonClass(
  variant: keyof typeof variants = 'primary',
  size: keyof typeof sizes = 'md',
  extra = ''
): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}
