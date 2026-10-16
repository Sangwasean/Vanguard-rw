import type { Metadata } from 'next';
import { NotificationsCentre } from '@/components/notifications/NotificationsCentre';

export const metadata: Metadata = { title: 'Notifications' };

export default function NotificationsPage() {
  return (
    <div className="container-page py-6 pb-10">
      <NotificationsCentre />
    </div>
  );
}