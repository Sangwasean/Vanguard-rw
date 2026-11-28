import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DashboardRouter } from '@/components/dashboard/DashboardRouter';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6 md:py-8">
      <Suspense fallback={<div className="h-10 w-72 animate-pulse rounded-lg bg-line/70" aria-hidden="true" />}>
        <DashboardRouter />
      </Suspense>
    </div>
  );
}
