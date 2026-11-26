import { PitchLines } from '@/components/ui/PitchLines';
import { VanguardMark } from '@/components/layout/VanguardMark';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[2fr_3fr]">
      <div className="relative isolate hidden overflow-hidden bg-pitch-dark text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <VanguardMark />
        <PitchLines className="pointer-events-none absolute -right-1/4 top-1/3 -z-10 h-[65%] w-[125%] -rotate-12 text-white/20" />
        <span className="absolute left-1/3 top-1/2 -z-10 size-5 rounded-full bg-sun ring-8 ring-sun/20" aria-hidden="true" />
        <p className="max-w-xs font-display text-4xl font-extrabold leading-tight xl:text-5xl">Youth sport in Rwanda.</p>
      </div>
      <div className="px-5 py-6 sm:px-10 lg:flex lg:items-center lg:justify-center lg:py-12">
        <div className="mx-auto w-full max-w-lg">
          <div className="mb-10 text-pitch-dark lg:hidden"><VanguardMark /></div>
          {children}
        </div>
      </div>
    </div>
  );
}
