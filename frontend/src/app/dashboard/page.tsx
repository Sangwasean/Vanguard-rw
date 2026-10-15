import type { Metadata } from 'next';
import { getDashboardData } from '@/lib/dashboard-data';
import { DashboardRouter } from '@/components/dashboard/DashboardRouter';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const data = await getDashboardData();
  return (
    <div className="container-page py-6 pb-10">
      <DashboardRouter data={data} />
    </div>
  );
}
