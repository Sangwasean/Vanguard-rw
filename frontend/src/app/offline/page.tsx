import Link from 'next/link';
import { Ticket } from 'lucide-react';
import { ErrorScene, NoSignalArt } from '@/components/errors/ErrorScene';

export const metadata = { title: 'Offline' };

export default function OfflinePage() {
  return (
    <ErrorScene insideMain eyebrow={<>No connection</>} title={<>You&apos;ve lost the <span className="text-sun">signal</span>.</>} art={<NoSignalArt />}>
      <p>This page hasn&apos;t been saved on your phone yet, so it needs an internet connection. Your event passes are saved and still work offline.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/me/passes" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-ink shadow-lg transition hover:bg-sun">
          <Ticket className="size-4" aria-hidden="true" />Open my passes
        </Link>
      </div>
    </ErrorScene>
  );
}
