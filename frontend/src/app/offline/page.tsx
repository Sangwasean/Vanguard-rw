import Link from 'next/link';
import { buttonClass } from '@/lib/ui';

export const metadata = { title: 'Offline' };

export default function OfflinePage() {
  return (
    <div className="container-page max-w-md py-16 text-center">
      <h1 className="text-3xl font-extrabold">You are offline</h1>
      <p className="mt-2 text-mute">This page has not been saved on your phone yet. Your event passes are still available.</p>
      <Link href="/me/passes" className={buttonClass('primary', 'lg', 'mt-6')}>Open my passes</Link>
    </div>
  );
}
