import type { Metadata } from 'next';
import { SentRequestsPage } from '@/components/requests/SentRequestsPage';

export const metadata: Metadata = { title: 'Contact requests' };

export default function RequestsPage() {
  return (
    <div className="container-page py-6 pb-10">
      <SentRequestsPage />
    </div>
  );
}
