import Link from 'next/link';

export function VanguardMark() {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-3 font-display text-xl font-extrabold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" width={32} height={32} alt="" />
      Vanguard
    </Link>
  );
}
