import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ClubManagePage } from '@/components/club/ClubManage';

export const metadata: Metadata = { title: 'Club management' };

export default function ClubManageRoute() {
  return (
    <div className="container-page py-8">
      <Suspense>
        <ClubManagePage />
      </Suspense>
    </div>
  );
}
